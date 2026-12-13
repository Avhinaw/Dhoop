import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { type Response } from 'express';
import { type Model, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import type { AuthUser } from '../common/types/authenticated-request';
import { ProjectsService } from '../projects/projects.service';
import { ArchiveService } from './archive.service';
import { BuildFileService } from './build-file.service';
import type { BuildDto } from './dto/build.dto';
import type { CreateBuildDto } from './dto/create-build.dto';
import { generateExpoProject } from './codegen-loader';
import { GitHubService, type DispatchBuildInput } from './github.service';
import type { GitHubOidcClaims } from './github-oidc.guard';
import { Build, type BuildStatus } from './schemas/build.schema';

type BuildLean = Build & { _id: Types.ObjectId };

const TERMINAL_STATUSES: BuildStatus[] = ['succeeded', 'failed', 'cancelled', 'timed_out'];
const ACTIVE_STATUSES: BuildStatus[] = ['dispatching', 'in_progress'];

@Injectable()
export class BuildsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BuildsService.name);
  private readonly maxDailyBuilds: number;
  private readonly globalConcurrency: number;
  private readonly maxQueue: number;
  private readonly sourceMaxBytes: number;
  private readonly sourceMaxUncompressedBytes: number;
  private readonly apkMaxBytes: number;
  private readonly sourceTtlHours: number;
  private readonly artifactTtlHours: number;
  private readonly historyLimit: number;
  private readonly historyRetentionDays: number;
  private readonly timeoutMinutes: number;
  private readonly intervalMs = 30_000;
  private interval?: NodeJS.Timeout;
  private pumping = false;
  private ticking = false;

  constructor(
    @InjectModel(Build.name) private readonly builds: Model<Build>,
    private readonly config: ConfigService,
    private readonly projects: ProjectsService,
    private readonly github: GitHubService,
    private readonly files: BuildFileService,
    private readonly archives: ArchiveService,
  ) {
    this.maxDailyBuilds = config.getOrThrow<number>('BUILD_DAILY_LIMIT');
    this.globalConcurrency = config.getOrThrow<number>('BUILD_MAX_GLOBAL_CONCURRENCY');
    this.maxQueue = config.getOrThrow<number>('BUILD_MAX_QUEUE');
    this.sourceMaxBytes = config.getOrThrow<number>('BUILD_SOURCE_MAX_BYTES');
    this.sourceMaxUncompressedBytes = config.getOrThrow<number>('BUILD_SOURCE_MAX_UNCOMPRESSED_BYTES');
    this.apkMaxBytes = config.getOrThrow<number>('BUILD_APK_MAX_BYTES');
    this.sourceTtlHours = config.getOrThrow<number>('BUILD_SOURCE_TTL_HOURS');
    this.artifactTtlHours = config.getOrThrow<number>('BUILD_ARTIFACT_TTL_HOURS');
    this.historyLimit = config.getOrThrow<number>('BUILD_HISTORY_LIMIT');
    this.historyRetentionDays = config.getOrThrow<number>('BUILD_HISTORY_RETENTION_DAYS');
    this.timeoutMinutes = config.getOrThrow<number>('BUILD_TIMEOUT_MINUTES');
  }

  onModuleInit(): void {
    this.interval = setInterval(() => {
      void this.runQueueTick().catch((error: unknown) => {
        this.logger.error('Build queue tick failed', error instanceof Error ? error.stack : undefined);
      });
    }, this.intervalMs);
    this.interval.unref();
    void this.runQueueTick().catch((error: unknown) => {
      this.logger.error('Initial build queue tick failed', error instanceof Error ? error.stack : undefined);
    });
  }

  onModuleDestroy(): void {
    if (this.interval) clearInterval(this.interval);
  }

  async create(user: AuthUser, dto: CreateBuildDto, file?: Express.Multer.File): Promise<BuildDto> {
    this.github.assertConfigured();
    if (dto.platform !== 'android' && dto.platform !== 'ios' && dto.platform !== 'web') {
      throw new BadRequestException('Unsupported build platform');
    }
    const project = await this.projects.get(user.id, dto.projectId);
    let sourceArchive: Buffer;

    if (dto.sourceMode === 'upload') {
      if (!file) throw new BadRequestException('Upload a React Native CLI project ZIP as sourceArchive');
      if (!Buffer.isBuffer(file.buffer) || file.size === 0) {
        throw new BadRequestException('The uploaded sourceArchive is empty or invalid');
      }
      if (file.size > this.sourceMaxBytes) {
        throw new PayloadTooLargeException(`Source ZIPs are limited to ${this.sourceMaxBytes} bytes`);
      }
      await this.archives.validateReactNativeCliArchive(file.buffer, this.sourceMaxUncompressedBytes);
      sourceArchive = file.buffer;
    } else {
      if (file) throw new BadRequestException('Do not upload sourceArchive when sourceMode is editor');
      try {
        const generated = generateExpoProject({
          schemaVersion: project.schemaVersion,
          name: project.name,
          screens: project.screens,
          theme: project.theme ?? 'light',
          apiRequests: project.apiRequests ?? [],
          metadata: project.metadata,
          designTokens: project.designTokens,
          variables: project.variables,
          navigation: project.navigation,
          assets: project.assets,
          customCode: project.customCode,
        });
        sourceArchive = await this.archives.createProjectArchive(generated.files);
      } catch (error) {
        const detail = error instanceof Error ? error.message.slice(0, 300) : 'invalid project data';
        throw new BadRequestException(`The saved editor project cannot be generated: ${detail}`);
      }
    }

    const now = new Date();
    const utcDayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const [dailyCount, queuedCount] = await Promise.all([
      this.builds.countDocuments({ userId: new Types.ObjectId(user.id), createdAt: { $gte: utcDayStart } }).exec(),
      this.builds.countDocuments({ status: 'queued' }).exec(),
    ]);
    if (dailyCount >= this.maxDailyBuilds) {
      throw new ConflictException(`Daily APK build limit reached (${this.maxDailyBuilds} per UTC day)`);
    }
    if (queuedCount >= this.maxQueue) throw new ConflictException('The APK build queue is full; try again later');

    const buildId = randomUUID();
    const sourceFileId = await this.files.store(sourceArchive, 'source.zip', {
      buildId,
      kind: 'source',
      sourceMode: dto.sourceMode,
    });
    let created: Build;
    try {
      created = await this.builds.create({
        buildId,
        userId: new Types.ObjectId(user.id),
        activeUserId: new Types.ObjectId(user.id),
        projectId: new Types.ObjectId(project.id),
        sourceMode: dto.sourceMode,
        appName: dto.appName,
        packageName: dto.packageName,
        versionName: dto.versionName,
        versionCode: dto.versionCode,
        buildType: dto.buildType,
        sourceFileId,
        sourceExpiresAt: new Date(now.getTime() + this.sourceTtlHours * 60 * 60_000),
        historyExpiresAt: new Date(now.getTime() + this.historyRetentionDays * 24 * 60 * 60_000),
        status: 'queued',
        stage: 'queued',
      });
    } catch (error) {
      await this.files.delete(sourceFileId);
      if (this.isDuplicateKey(error)) {
        throw new ConflictException('You already have an active APK build');
      }
      throw error;
    }

    await this.pruneHistory(user.id);
    void this.pumpQueue().catch((error: unknown) => {
      this.logger.error('Could not dispatch queued builds', error instanceof Error ? error.stack : undefined);
    });
    return this.toDto(created);
  }

  async list(userId: string): Promise<BuildDto[]> {
    const records = await this.builds
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(this.historyLimit)
      .lean<BuildLean[]>()
      .exec();
    return records.map((record) => this.toDto(record));
  }

  async get(userId: string, buildId: string): Promise<BuildDto> {
    const record = await this.requireOwned(userId, buildId);
    await this.sync(record);
    const current = await this.requireOwned(userId, buildId);
    return this.toDto(current);
  }

  async getLogs(userId: string, buildId: string): Promise<string> {
    const record = await this.requireOwned(userId, buildId);
    if (!record.githubRunId) throw new ConflictException('Build logs are not available until the workflow starts');
    const compressedLogs = await this.github.getRunLogs(record.githubRunId);
    return this.archives.extractLogs(compressedLogs);
  }

  async getSourceArchive(buildId: string, claims: GitHubOidcClaims): Promise<Buffer> {
    const runId = Number(claims.run_id);
    const run = await this.github.verifyWorkflowRun(runId, buildId);
    if (run.status !== 'in_progress') throw new ConflictException('The matching GitHub workflow is not running');

    const now = new Date();
    const staleClaimBefore = new Date(now.getTime() - 3 * 60_000);
    const record = await this.builds
      .findOneAndUpdate(
        {
          buildId,
          status: { $in: ACTIVE_STATUSES },
          sourceFileId: { $exists: true },
          sourceDownloadedAt: { $exists: false },
          sourceExpiresAt: { $gt: now },
          $and: [
            { $or: [{ githubRunId: { $exists: false } }, { githubRunId: runId }] },
            { $or: [{ sourceClaimedAt: { $exists: false } }, { sourceClaimedAt: { $lt: staleClaimBefore } }] },
          ],
        },
        { $set: { githubRunId: runId, sourceClaimedAt: now, stage: 'transferring source' } },
        { new: true },
      )
      .lean<BuildLean>()
      .exec();
    if (!record?.sourceFileId) throw new ConflictException('The source archive was already transferred or has expired');

    let archive: Buffer;
    try {
      archive = await this.files.read(record.sourceFileId, this.sourceMaxBytes);
    } catch (error) {
      await this.builds.updateOne({ buildId, sourceClaimedAt: now }, { $unset: { sourceClaimedAt: 1 } }).exec();
      throw error;
    }

    const consumed = await this.builds
      .findOneAndUpdate(
        { buildId, sourceClaimedAt: now, sourceFileId: record.sourceFileId },
        {
          $set: { sourceDownloadedAt: new Date(), stage: 'validating source' },
          $unset: { sourceFileId: 1, sourceClaimedAt: 1 },
        },
        { new: true },
      )
      .lean<BuildLean>()
      .exec();
    if (!consumed) throw new ConflictException('The source archive transfer could not be completed');
    await this.files.delete(record.sourceFileId);
    return archive;
  }

  async streamSource(buildId: string, claims: GitHubOidcClaims, response: Response): Promise<void> {
    const archive = await this.getSourceArchive(buildId, claims);
    response.setHeader('Content-Type', 'application/zip');
    response.setHeader('Content-Disposition', 'attachment; filename="source.zip"');
    response.setHeader('Cache-Control', 'no-store');
    response.send(archive);
  }

  async download(userId: string, buildId: string, response: Response): Promise<void> {
    const record = await this.requireOwned(userId, buildId);
    if (record.status !== 'succeeded' || !record.artifactFileId || !record.artifactFilename) {
      throw new ConflictException('The APK is not available or has already expired');
    }
    this.files.streamToResponse(
      record.artifactFileId,
      record.artifactFilename,
      response,
      false,
      'application/vnd.android.package-archive',
      () => this.consumeArtifact(buildId, record.artifactFileId!),
    );
  }

  async runQueueTick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.cleanupExpired();
      const active = await this.builds
        .find({ status: { $in: ACTIVE_STATUSES } })
        .sort({ createdAt: 1 })
        .limit(this.globalConcurrency + 5)
        .lean<BuildLean[]>()
        .exec();
      for (const record of active) await this.sync(record);
      await this.pumpQueue();
    } finally {
      this.ticking = false;
    }
  }

  private async sync(record: BuildLean | Build): Promise<void> {
    if (!ACTIVE_STATUSES.includes(record.status)) return;
    if (Date.now() - record.createdAt.getTime() > this.timeoutMinutes * 60_000 + 5 * 60_000) {
      if (record.githubRunId) {
        try {
          await this.github.cancelRun(record.githubRunId);
        } catch (error) {
          this.logger.error(
            `Could not cancel timed-out GitHub run ${record.githubRunId}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }
      await this.finish(record.buildId, 'timed_out', 'Build exceeded the configured timeout');
      return;
    }
    let run = record.githubRunId ? await this.github.getRun(record.githubRunId) : await this.github.findRun(record.buildId, record.createdAt);
    if (!run) {
      const dispatchStartedAt = record.dispatchStartedAt?.getTime() ?? record.createdAt.getTime();
      if (Date.now() - dispatchStartedAt > 5 * 60_000) {
        await this.finish(record.buildId, 'failed', 'GitHub Actions did not start the dispatched workflow');
      }
      return;
    }

    const githubRunId = run.id;
    if (run.status === 'completed') {
      if (run.conclusion !== 'success') {
        const status: BuildStatus =
          run.conclusion === 'cancelled' ? 'cancelled' : run.conclusion === 'timed_out' ? 'timed_out' : 'failed';
        await this.finish(record.buildId, status, `GitHub Actions concluded with ${run.conclusion ?? 'unknown'}`);
        return;
      }
      await this.retrieveArtifact(record.buildId, githubRunId);
      return;
    }

    const jobs = await this.github.getRunJobs(githubRunId);
    const activeStep = jobs.flatMap((job) => job.steps ?? []).find((step) => step.status === 'in_progress');
    const stage = activeStep ? this.stageFor(activeStep.name) : run.status === 'queued' ? 'waiting for runner' : 'preparing';
    await this.builds
      .updateOne(
        { buildId: record.buildId, status: { $in: ACTIVE_STATUSES } },
        { $set: { githubRunId, status: run.status === 'queued' ? 'dispatching' : 'in_progress', stage } },
      )
      .exec();
  }

  private async retrieveArtifact(buildId: string, runId: number): Promise<void> {
    const record = await this.builds.findOne({ buildId }).lean<BuildLean>().exec();
    if (!record || record.status === 'succeeded' || !ACTIVE_STATUSES.includes(record.status)) return;
    const artifact = await this.github.getBuildArtifact(runId, buildId);
    if (!artifact) {
      const artifactWaitStartedAt = record.artifactWaitStartedAt ?? new Date();
      if (Date.now() - artifactWaitStartedAt.getTime() > 10 * 60_000) {
        await this.finish(buildId, 'failed', 'The completed workflow did not upload an APK artifact');
      } else {
        await this.builds.updateOne(
          { buildId },
          { $set: { githubRunId: runId, stage: 'waiting for APK artifact', artifactWaitStartedAt } },
        ).exec();
      }
      return;
    }

    let artifactFileId: Types.ObjectId | undefined;
    try {
      const archive = await this.github.downloadArtifact(
        artifact.id,
        this.apkMaxBytes + 100_000_000,
      );
      const apk = await this.archives.extractApk(archive, this.apkMaxBytes);
      artifactFileId = await this.files.store(apk.buffer, apk.filename, { buildId, kind: 'apk' });
      const saved = await this.builds
        .updateOne(
          { buildId, status: { $in: ACTIVE_STATUSES } },
          {
            $set: {
              status: 'succeeded',
              stage: 'completed',
              artifactFileId,
              artifactFilename: apk.filename,
              githubRunId: runId,
              githubArtifactId: artifact.id,
              githubArtifactName: artifact.name,
              completedAt: new Date(),
              artifactExpiresAt: new Date(Date.now() + this.artifactTtlHours * 60 * 60_000),
              historyExpiresAt: new Date(Date.now() + this.historyRetentionDays * 24 * 60 * 60_000),
            },
            $unset: { activeUserId: 1, globalSlot: 1 },
          },
        )
        .exec();
      if (saved.modifiedCount === 0) {
        await this.files.delete(artifactFileId);
        return;
      }
    } catch (error) {
      if (artifactFileId) await this.files.delete(artifactFileId);
      const detail = error instanceof Error ? error.message.slice(0, 500) : 'Artifact retrieval failed';
      await this.finish(buildId, 'failed', detail);
      return;
    }

    try {
      await this.github.deleteArtifact(artifact.id);
    } catch (error) {
      this.logger.error(
        `Could not delete GitHub artifact ${artifact.id}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async pumpQueue(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    try {
      for (let attempt = 0; attempt < this.globalConcurrency; attempt++) {
        const usedSlots = new Set(
          (await this.builds.distinct('globalSlot', { globalSlot: { $exists: true } }).exec()) as number[],
        );
        const slot = Array.from({ length: this.globalConcurrency }, (_value, index) => index).find(
          (index) => !usedSlots.has(index),
        );
        if (slot === undefined) return;

        const build = await this.builds
          .findOneAndUpdate(
            { status: 'queued', globalSlot: { $exists: false } },
            { $set: { status: 'dispatching', globalSlot: slot, stage: 'dispatching', dispatchStartedAt: new Date() } },
            { new: true, sort: { createdAt: 1 } },
          )
          .lean<BuildLean>()
          .exec();
        if (!build) return;

        try {
          await this.github.dispatch({
            buildId: build.buildId,
            appName: build.appName,
            packageName: build.packageName,
            versionName: build.versionName,
            versionCode: build.versionCode,
            buildType: build.buildType,
            sourceMode: build.sourceMode,
            reactNativeVersion: this.config.getOrThrow<string>('BUILD_REACT_NATIVE_VERSION'),
            timeoutMinutes: this.timeoutMinutes,
          } satisfies DispatchBuildInput);
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'GitHub workflow dispatch failed';
          await this.finish(build.buildId, 'failed', detail.slice(0, 500));
        }
      }
    } finally {
      this.pumping = false;
    }
  }

  private async finish(buildId: string, status: BuildStatus, errorInfo = ''): Promise<void> {
    const record = await this.builds
      .findOneAndUpdate(
        { buildId, status: { $in: ['queued', ...ACTIVE_STATUSES] } },
        {
          $set: {
            status,
            stage: status === 'succeeded' ? 'completed' : status,
            errorInfo,
            completedAt: new Date(),
            historyExpiresAt: new Date(Date.now() + this.historyRetentionDays * 24 * 60 * 60_000),
          },
          $unset: { activeUserId: 1, globalSlot: 1 },
        },
        { new: true },
      )
      .lean<BuildLean>()
      .exec();
    if (record?.sourceFileId) {
      await this.files.delete(record.sourceFileId);
      await this.builds.updateOne({ buildId }, { $unset: { sourceFileId: 1 } }).exec();
    }
  }

  private async cleanupExpired(): Promise<void> {
    const now = new Date();
    const expiredSources = await this.builds
      .find({ sourceFileId: { $exists: true }, sourceExpiresAt: { $lte: now }, status: { $in: ['queued', ...ACTIVE_STATUSES] } })
      .limit(50)
      .lean<BuildLean[]>()
      .exec();
    for (const record of expiredSources) {
      await this.finish(record.buildId, 'timed_out', 'The source archive expired before transfer to GitHub Actions');
    }

    const expiredArtifacts = await this.builds
      .find({ artifactFileId: { $exists: true }, artifactExpiresAt: { $lte: now } })
      .limit(50)
      .lean<BuildLean[]>()
      .exec();
    for (const record of expiredArtifacts) {
      if (record.artifactFileId) await this.files.delete(record.artifactFileId);
      await this.builds.updateOne({ buildId: record.buildId }, { $unset: { artifactFileId: 1 } }).exec();
    }

    const expiredHistory = await this.builds
      .find({ historyExpiresAt: { $lte: now }, status: { $in: TERMINAL_STATUSES } })
      .limit(50)
      .lean<BuildLean[]>()
      .exec();
    for (const record of expiredHistory) await this.removeRecord(record);
  }

  private async pruneHistory(userId: string): Promise<void> {
    const excess = await this.builds
      .find({ userId: new Types.ObjectId(userId), status: { $in: TERMINAL_STATUSES } })
      .sort({ createdAt: -1 })
      .skip(this.historyLimit)
      .lean<BuildLean[]>()
      .exec();
    for (const record of excess) await this.removeRecord(record);
  }

  private async removeRecord(record: BuildLean): Promise<void> {
    if (record.sourceFileId) await this.files.delete(record.sourceFileId);
    if (record.artifactFileId) await this.files.delete(record.artifactFileId);
    await this.builds.deleteOne({ _id: record._id }).exec();
  }

  private async consumeArtifact(buildId: string, fileId: Types.ObjectId): Promise<void> {
    const update = await this.builds
      .updateOne(
        { buildId, artifactFileId: fileId },
        { $set: { artifactDownloadedAt: new Date() }, $unset: { artifactFileId: 1 } },
      )
      .exec();
    if (update.modifiedCount > 0) await this.files.delete(fileId);
  }

  private async requireOwned(userId: string, buildId: string): Promise<BuildLean> {
    const record = await this.builds
      .findOne({ buildId, userId: new Types.ObjectId(userId) })
      .lean<BuildLean>()
      .exec();
    if (!record) throw new NotFoundException('Build not found');
    return record;
  }

  private toDto(record: BuildLean | Build): BuildDto {
    const buildId = 'buildId' in record ? record.buildId : '';
    return {
      id: buildId,
      projectId: record.projectId.toString(),
      sourceMode: record.sourceMode,
      status: record.status,
      stage: record.stage,
      ...(record.errorInfo ? { errorInfo: record.errorInfo } : {}),
      ...(record.artifactFilename && record.artifactFileId ? { artifactFilename: record.artifactFilename } : {}),
      versionCode: record.versionCode,
      versionName: record.versionName,
      createdAt: record.createdAt,
      ...(record.completedAt ? { completedAt: record.completedAt } : {}),
    };
  }

  private stageFor(step: string): string {
    const normalized = step.toLowerCase();
    if (normalized.includes('download') || normalized.includes('transfer')) return 'transferring source';
    if (normalized.includes('install') || normalized.includes('dependency')) return 'installing dependencies';
    if (normalized.includes('gradle') || normalized.includes('build')) return 'compiling Android app';
    if (normalized.includes('sign')) return 'signing APK';
    if (normalized.includes('artifact')) return 'retrieving APK artifact';
    return step.slice(0, 100);
  }

  private isDuplicateKey(error: unknown): boolean {
    return !!error && typeof error === 'object' && 'code' in error && error.code === 11000;
  }
}
