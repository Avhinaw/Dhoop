import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, type Model, Types } from 'mongoose';
import type { CreateProjectDto } from './dto/create-project.dto';
import type { ListProjectsDto } from './dto/list-projects.dto';
import type {
  ProjectDataDto,
  ProjectDto,
  ProjectExportDto,
  ProjectListDto,
  ProjectSecretsDto,
  ProxyResponseDto,
  VersionDto,
  VersionSummaryDto,
} from './dto/project.dto';
import { generateExpoProject } from '../builds/codegen-loader';
import { zipFiles } from '../common/zip';
import type { SaveProjectDataDto } from './dto/save-project-data.dto';
import type { UpdateProjectDto } from './dto/update-project.dto';
import {
  type ProjectLean,
  type VersionLean,
  toDataDto,
  toProjectDto,
  toSummary,
  toVersionDto,
  toVersionSummary,
} from './projects.mapper';
import { CURRENT_SCHEMA_VERSION, defaultScreens, validateProjectData } from './project-data.validator';
import { Project } from './schemas/project.schema';
import { ProjectVersion } from './schemas/project-version.schema';

const oid = (id: string): Types.ObjectId => new Types.ObjectId(id);
const nameKeyOf = (name: string): string => name.toLowerCase();
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Every query here is scoped to the owner, and a project that belongs to someone else
 * looks exactly like one that doesn't exist (404), so ids can't be probed.
 */
@Injectable()
export class ProjectsService {
  private readonly maxProjects: number;
  private readonly maxVersions: number;

  constructor(
    @InjectModel(Project.name) private readonly projects: Model<Project>,
    @InjectModel(ProjectVersion.name) private readonly versions: Model<ProjectVersion>,
    config: ConfigService,
  ) {
    this.maxProjects = config.getOrThrow<number>('MAX_PROJECTS_PER_USER');
    this.maxVersions = config.getOrThrow<number>('MAX_VERSIONS_PER_PROJECT');
  }

  // ---- projects ----

  async create(ownerId: string, dto: CreateProjectDto): Promise<ProjectDto> {
    const schemaVersion = dto.schemaVersion ?? CURRENT_SCHEMA_VERSION;
    const screens = (dto.screens as Record<string, unknown>[] | undefined) ?? defaultScreens();
    this.assertValidData(schemaVersion, screens, dto.apiRequests);

    if ((await this.projects.countDocuments({ ownerId: oid(ownerId) }).exec()) >= this.maxProjects) {
      throw new ForbiddenException(`You can have at most ${this.maxProjects} projects`);
    }
    const created = await this.projects.create({
      ownerId: oid(ownerId),
      name: dto.name,
      nameKey: nameKeyOf(dto.name),
      description: dto.description ?? '',
      schemaVersion,
      screens,
      screenCount: screens.length,
      theme: dto.theme ?? 'light',
      apiRequests: (dto.apiRequests as Record<string, unknown>[] | undefined) ?? [],
      metadata: dto.metadata ?? {},
      designTokens: dto.designTokens ?? {},
      variables: (dto.variables as Record<string, unknown>[] | undefined) ?? [],
      navigation: dto.navigation ?? {},
      assets: (dto.assets as Record<string, unknown>[] | undefined) ?? [],
      customCode: dto.customCode ?? {},
    });
    return toProjectDto(created.toObject() as ProjectLean);
  }

  async list(ownerId: string, query: ListProjectsDto): Promise<ProjectListDto> {
    const filter: FilterQuery<Project> = { ownerId: oid(ownerId) };
    if (query.search) filter.name = { $regex: escapeRegExp(query.search), $options: 'i' };

    const direction = query.order === 'asc' ? 1 : -1;
    const sortField = query.sort === 'name' ? 'nameKey' : query.sort;
    const [items, total] = await Promise.all([
      this.projects
        .find(filter)
        .select('-screens')
        .sort({ [sortField]: direction, _id: direction })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean<ProjectLean[]>()
        .exec(),
      this.projects.countDocuments(filter).exec(),
    ]);
    return {
      items: items.map(toSummary),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async get(ownerId: string, id: string): Promise<ProjectDto> {
    return toProjectDto(await this.require(ownerId, id));
  }

  async updateMeta(ownerId: string, id: string, dto: UpdateProjectDto): Promise<ProjectDto> {
    const changes: Partial<Pick<Project, 'name' | 'nameKey' | 'description'>> = {};
    if (dto.name !== undefined) {
      changes.name = dto.name;
      changes.nameKey = nameKeyOf(dto.name);
    }
    if (dto.description !== undefined) changes.description = dto.description;
    if (Object.keys(changes).length === 0) throw new BadRequestException('Nothing to update');

    const updated = await this.projects
      .findOneAndUpdate({ _id: oid(id), ownerId: oid(ownerId) }, { $set: changes }, { new: true })
      .lean<ProjectLean>()
      .exec();
    if (!updated) throw new NotFoundException('Project not found');
    return toProjectDto(updated);
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const deleted = await this.projects.deleteOne({ _id: oid(id), ownerId: oid(ownerId) }).exec();
    if (deleted.deletedCount === 0) throw new NotFoundException('Project not found');
    await this.versions.deleteMany({ projectId: oid(id) }).exec();
  }

  async duplicate(ownerId: string, id: string, name?: string): Promise<ProjectDto> {
    const source = await this.require(ownerId, id);
    if ((await this.projects.countDocuments({ ownerId: oid(ownerId) }).exec()) >= this.maxProjects) {
      throw new ForbiddenException(`You can have at most ${this.maxProjects} projects`);
    }
    const copyName = (name ?? `${source.name} (copy)`).slice(0, 100);
    const copy = await this.projects.create({
      ownerId: oid(ownerId),
      name: copyName,
      nameKey: nameKeyOf(copyName),
      description: source.description,
      schemaVersion: source.schemaVersion,
      screens: structuredClone(source.screens),
      screenCount: source.screenCount,
      theme: source.theme,
      apiRequests: structuredClone(source.apiRequests ?? []),
      metadata: structuredClone(source.metadata ?? {}),
      designTokens: structuredClone(source.designTokens ?? {}),
      variables: structuredClone(source.variables ?? []),
      navigation: structuredClone(source.navigation ?? {}),
      assets: structuredClone(source.assets ?? []),
      customCode: structuredClone(source.customCode ?? {}),
    });
    return toProjectDto(copy.toObject() as ProjectLean);
  }

  async deleteAllForOwner(ownerId: string): Promise<void> {
    await this.projects.deleteMany({ ownerId: oid(ownerId) }).exec();
    await this.versions.deleteMany({ ownerId: oid(ownerId) }).exec();
  }

  // ---- project data (the screens and component trees) ----

  async getData(ownerId: string, id: string): Promise<ProjectDataDto> {
    return toDataDto(await this.require(ownerId, id));
  }

  /** Replaces the project's data. With `revision`, fails with 409 if someone saved in between. */
  async saveData(ownerId: string, id: string, dto: SaveProjectDataDto): Promise<ProjectDataDto> {
    const screens = dto.screens as Record<string, unknown>[];
    this.assertValidData(dto.schemaVersion, screens, dto.apiRequests);

    const filter: FilterQuery<Project> = { _id: oid(id), ownerId: oid(ownerId) };
    if (dto.revision !== undefined) filter.revision = dto.revision;

    const updated = await this.projects
      .findOneAndUpdate(
        filter,
        {
          $set: {
            schemaVersion: dto.schemaVersion,
            screens,
            screenCount: screens.length,
            ...(dto.theme === undefined ? {} : { theme: dto.theme }),
            ...(dto.apiRequests === undefined ? {} : { apiRequests: dto.apiRequests }),
            ...(dto.metadata === undefined ? {} : { metadata: dto.metadata }),
            ...(dto.designTokens === undefined ? {} : { designTokens: dto.designTokens }),
            ...(dto.variables === undefined ? {} : { variables: dto.variables }),
            ...(dto.navigation === undefined ? {} : { navigation: dto.navigation }),
            ...(dto.assets === undefined ? {} : { assets: dto.assets }),
            ...(dto.customCode === undefined ? {} : { customCode: dto.customCode }),
          },
          $inc: { revision: 1 },
        },
        { new: true },
      )
      .lean<ProjectLean>()
      .exec();
    if (updated) return toDataDto(updated);

    await this.require(ownerId, id); // 404 if it isn't theirs
    throw new ConflictException('The project was changed since you loaded it. Reload and try again.');
  }

  // ---- versions (snapshots) ----

  async createVersion(ownerId: string, id: string, label = ''): Promise<VersionSummaryDto> {
    return toVersionSummary(await this.snapshot(await this.require(ownerId, id), label));
  }

  async listVersions(ownerId: string, id: string): Promise<VersionSummaryDto[]> {
    const project = await this.require(ownerId, id);
    const found = await this.versions
      .find({ projectId: project._id })
      .select('-screens')
      .sort({ createdAt: -1, _id: -1 })
      .lean<VersionLean[]>()
      .exec();
    return found.map(toVersionSummary);
  }

  async getVersion(ownerId: string, id: string, versionId: string): Promise<VersionDto> {
    return toVersionDto(await this.requireVersion(ownerId, id, versionId));
  }

  /** Puts a snapshot's data back. The current data is snapshotted first, so a restore can be undone. */
  async restoreVersion(ownerId: string, id: string, versionId: string): Promise<ProjectDto> {
    const project = await this.require(ownerId, id);
    const version = await this.requireVersion(ownerId, id, versionId);
    await this.snapshot(project, 'Before restore');

    const updated = await this.projects
      .findOneAndUpdate(
        { _id: project._id, ownerId: oid(ownerId) },
        {
          $set: {
            schemaVersion: version.schemaVersion,
            screens: version.screens,
            screenCount: version.screens.length,
            theme: version.theme ?? 'light',
            apiRequests: version.apiRequests ?? [],
            metadata: version.metadata ?? {},
            designTokens: version.designTokens ?? {},
            variables: version.variables ?? [],
            navigation: version.navigation ?? {},
            assets: version.assets ?? [],
            customCode: version.customCode ?? {},
          },
          $inc: { revision: 1 },
        },
        { new: true },
      )
      .lean<ProjectLean>()
      .exec();
    if (!updated) throw new NotFoundException('Project not found');
    return toProjectDto(updated);
  }

  async removeVersion(ownerId: string, id: string, versionId: string): Promise<void> {
    const version = await this.requireVersion(ownerId, id, versionId);
    await this.versions.deleteOne({ _id: version._id }).exec();
  }

  // ---- export ----

  async exportProject(ownerId: string, id: string): Promise<ProjectExportDto> {
    const project = await this.require(ownerId, id);
    try {
      return generateExpoProject({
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
    } catch (error) {
      const detail = error instanceof Error ? error.message.slice(0, 300) : 'invalid project data';
      throw new BadRequestException(`The project cannot be exported: ${detail}`);
    }
  }

  async exportProjectZip(ownerId: string, id: string): Promise<{ filename: string; buffer: Buffer }> {
    const exported = await this.exportProject(ownerId, id);
    const buffer = await zipFiles(exported.files);
    return { filename: `${exported.slug}-expo.zip`, buffer };
  }

  // ---- secrets & server-side proxy ----

  async listSecretKeys(ownerId: string, id: string): Promise<ProjectSecretsDto> {
    const project = await this.require(ownerId, id);
    return { keys: Object.keys(project.secrets ?? {}).sort() };
  }

  async updateSecrets(
    ownerId: string,
    id: string,
    secretsPatch: Record<string, string | null>,
  ): Promise<ProjectSecretsDto> {
    const project = await this.require(ownerId, id);
    const next: Record<string, string> = { ...(project.secrets ?? {}) };
    for (const [key, value] of Object.entries(secretsPatch)) {
      const cleanKey = key.trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(cleanKey)) {
        throw new BadRequestException(`Invalid secret name "${key}"`);
      }
      if (value === null || value === '') {
        delete next[cleanKey];
      } else {
        next[cleanKey] = value;
      }
    }
    await this.projects.updateOne({ _id: project._id }, { $set: { secrets: next } }).exec();
    return { keys: Object.keys(next).sort() };
  }

  async proxyRequest(
    ownerId: string,
    id: string,
    input: { url: string; method: string; headers?: Record<string, string>; body?: string },
  ): Promise<ProxyResponseDto> {
    const project = await this.require(ownerId, id);
    const secrets = project.secrets ?? {};
    const replaceSecrets = (text: string): string =>
      text.replace(/\{\{secret:([A-Za-z_][A-Za-z0-9_]*)\}\}/g, (_m, key: string) => secrets[key] ?? '');

    const resolvedUrl = replaceSecrets(input.url.trim());
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(resolvedUrl);
    } catch {
      throw new BadRequestException('Proxy URL must be a valid http(s) URL');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new BadRequestException('Proxy URL must use http:// or https://');
    }

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(input.headers ?? {})) {
      headers[k] = replaceSecrets(v);
    }
    const method = (input.method || 'GET').toUpperCase();
    const body = method !== 'GET' && input.body !== undefined ? replaceSecrets(input.body) : undefined;
    if (body && !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(parsedUrl.toString(), {
      method,
      headers,
      ...(body === undefined ? {} : { body }),
    });
    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      data,
    };
  }

  // ---- helpers ----

  private async require(ownerId: string, id: string): Promise<ProjectLean> {
    const project = await this.projects.findOne({ _id: oid(id), ownerId: oid(ownerId) }).lean<ProjectLean>().exec();
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  private async requireVersion(ownerId: string, id: string, versionId: string): Promise<VersionLean> {
    const version = await this.versions
      .findOne({ _id: oid(versionId), projectId: oid(id), ownerId: oid(ownerId) })
      .lean<VersionLean>()
      .exec();
    if (!version) throw new NotFoundException('Version not found');
    return version;
  }

  /** Stores a snapshot, then drops the oldest ones beyond the per-project cap. */
  private async snapshot(project: ProjectLean, label: string): Promise<VersionLean> {
    const created = await this.versions.create({
      projectId: project._id,
      ownerId: project.ownerId,
      label,
      revision: project.revision,
      schemaVersion: project.schemaVersion,
      screens: structuredClone(project.screens),
      theme: project.theme ?? 'light',
      apiRequests: structuredClone(project.apiRequests ?? []),
      metadata: structuredClone(project.metadata ?? {}),
      designTokens: structuredClone(project.designTokens ?? {}),
      variables: structuredClone(project.variables ?? []),
      navigation: structuredClone(project.navigation ?? {}),
      assets: structuredClone(project.assets ?? []),
      customCode: structuredClone(project.customCode ?? {}),
    });

    const total = await this.versions.countDocuments({ projectId: project._id }).exec();
    if (total > this.maxVersions) {
      const oldest = await this.versions
        .find({ projectId: project._id })
        .select('_id')
        .sort({ createdAt: 1, _id: 1 })
        .limit(total - this.maxVersions)
        .lean<{ _id: Types.ObjectId }[]>()
        .exec();
      await this.versions.deleteMany({ _id: { $in: oldest.map((v) => v._id) } }).exec();
    }
    return created.toObject() as VersionLean;
  }

  private assertValidData(schemaVersion: number, screens: unknown, apiRequests?: unknown): void {
    const issues = validateProjectData(schemaVersion, screens, apiRequests);
    if (issues.length > 0) {
      throw new BadRequestException({ statusCode: 400, error: 'Bad Request', message: 'Invalid project data', errors: issues });
    }
  }
}
