import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface GitHubWorkflowRun {
  id: number;
  name: string | null;
  display_title: string;
  event: string;
  status: 'queued' | 'in_progress' | 'completed' | string;
  conclusion: string | null;
  html_url: string;
  run_started_at: string | null;
  updated_at: string;
  created_at: string;
  head_repository?: { full_name?: string } | null;
  path?: string;
}

export interface GitHubWorkflowJob {
  status: string;
  steps?: Array<{ name: string; status: string; conclusion: string | null }>;
}

export interface GitHubArtifact {
  id: number;
  name: string;
  size_in_bytes: number;
  expired: boolean;
  expires_at: string | null;
  workflow_run?: { id: number } | null;
}

export interface DispatchBuildInput {
  buildId: string;
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  buildType: 'debug' | 'release';
  sourceMode: 'upload' | 'editor';
  reactNativeVersion: string;
  timeoutMinutes: number;
}

interface GitHubRunList {
  workflow_runs: GitHubWorkflowRun[];
}

interface GitHubJobList {
  jobs: GitHubWorkflowJob[];
}

interface GitHubArtifactList {
  artifacts: GitHubArtifact[];
}

@Injectable()
export class GitHubService {
  private readonly logger = new Logger(GitHubService.name);
  private readonly apiBase = 'https://api.github.com';
  private readonly apiVersion = '2026-03-10';

  constructor(private readonly config: ConfigService) {}

  assertConfigured(): void {
    if (
      !this.config.get<string>('GITHUB_ACTIONS_TOKEN') ||
      !this.config.get<string>('GITHUB_BUILD_REPOSITORY')
    ) {
      throw new ServiceUnavailableException('APK builds are not configured on this server');
    }
  }

  async dispatch(input: DispatchBuildInput): Promise<void> {
    this.assertConfigured();
    const repository = this.repositoryPath();
    const workflow = encodeURIComponent(this.config.get<string>('GITHUB_BUILD_WORKFLOW', 'android-apk.yml'));
    const ref = this.config.get<string>('GITHUB_BUILD_REF', 'main');
    await this.request(`/repos/${repository}/actions/workflows/${workflow}/dispatches`, {
      method: 'POST',
      body: {
        ref,
        inputs: {
          build_id: input.buildId,
          app_name: input.appName,
          package_name: input.packageName,
          version_name: input.versionName,
          version_code: String(input.versionCode),
          build_type: input.buildType,
          source_mode: input.sourceMode,
          react_native_version: input.reactNativeVersion,
          timeout_minutes: String(input.timeoutMinutes),
        },
      },
      acceptedStatus: [200, 204],
    });
  }

  async findRun(buildId: string, createdAfter: Date): Promise<GitHubWorkflowRun | null> {
    const workflow = encodeURIComponent(this.config.get<string>('GITHUB_BUILD_WORKFLOW', 'android-apk.yml'));
    const result = await this.request<GitHubRunList>(
      `/repos/${this.repositoryPath()}/actions/workflows/${workflow}/runs?event=workflow_dispatch&per_page=100`,
    );
    const title = `Dhoop build ${buildId}`;
    const cutoff = createdAfter.getTime() - 60_000;
    return (
      result.workflow_runs.find(
        (run) =>
          run.display_title === title &&
          run.event === 'workflow_dispatch' &&
          new Date(run.created_at).getTime() >= cutoff,
      ) ?? null
    );
  }

  async getRun(runId: number): Promise<GitHubWorkflowRun> {
    return this.request(`/repos/${this.repositoryPath()}/actions/runs/${runId}`);
  }

  async getRunJobs(runId: number): Promise<GitHubWorkflowJob[]> {
    const result = await this.request<GitHubJobList>(
      `/repos/${this.repositoryPath()}/actions/runs/${runId}/jobs?per_page=100`,
    );
    return result.jobs;
  }

  async cancelRun(runId: number): Promise<void> {
    await this.request(`/repos/${this.repositoryPath()}/actions/runs/${runId}/cancel`, {
      method: 'POST',
      acceptedStatus: 202,
    });
  }

  async getRunLogs(runId: number): Promise<Buffer> {
    return this.requestBuffer(`/repos/${this.repositoryPath()}/actions/runs/${runId}/logs`, 25_000_000);
  }

  async getBuildArtifact(runId: number, buildId: string): Promise<GitHubArtifact | null> {
    const result = await this.request<GitHubArtifactList>(
      `/repos/${this.repositoryPath()}/actions/runs/${runId}/artifacts?per_page=100`,
    );
    const name = `dhoop-apk-${buildId}`;
    return result.artifacts.find((artifact) => artifact.name === name && !artifact.expired) ?? null;
  }

  async downloadArtifact(artifactId: number, maxBytes: number): Promise<Buffer> {
    return this.requestBuffer(
      `/repos/${this.repositoryPath()}/actions/artifacts/${artifactId}/zip`,
      maxBytes,
    );
  }

  async deleteArtifact(artifactId: number): Promise<void> {
    await this.request(`/repos/${this.repositoryPath()}/actions/artifacts/${artifactId}`, {
      method: 'DELETE',
      acceptedStatus: 204,
    });
  }

  async verifyWorkflowRun(runId: number, buildId: string): Promise<GitHubWorkflowRun> {
    const run = await this.getRun(runId);
    if (
      run.display_title !== `Dhoop build ${buildId}` ||
      run.event !== 'workflow_dispatch' ||
      run.head_repository?.full_name?.toLowerCase() !== this.repositoryPath().toLowerCase()
    ) {
      throw new ServiceUnavailableException('The workflow identity does not match this build');
    }
    return run;
  }

  private repositoryPath(): string {
    const repository = this.config.getOrThrow<string>('GITHUB_BUILD_REPOSITORY');
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
      throw new ServiceUnavailableException('The configured GitHub build repository is invalid');
    }
    return repository;
  }

  private async request<T = unknown>(
    pathname: string,
    options: { method?: string; body?: unknown; acceptedStatus?: number | readonly number[] } = {},
  ): Promise<T> {
    this.assertConfigured();
    const token = this.config.getOrThrow<string>('GITHUB_ACTIONS_TOKEN');
    let response: Response;
    try {
      response = await fetch(`${this.apiBase}${pathname}`, {
        method: options.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': this.apiVersion,
          'User-Agent': 'Dhoop-APK-Build-Service',
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        redirect: 'follow',
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      this.logger.error('GitHub API request failed', error instanceof Error ? error.message : String(error));
      throw new ServiceUnavailableException('GitHub Actions could not be reached');
    }
    const acceptedStatuses = options.acceptedStatus === undefined
      ? [200]
      : Array.isArray(options.acceptedStatus)
        ? options.acceptedStatus
        : [options.acceptedStatus];
    if (!acceptedStatuses.includes(response.status)) {
      const message = (await response.text()).slice(0, 500);
      this.logger.error(`GitHub API returned ${response.status}: ${message}`);
      throw new ServiceUnavailableException(`GitHub Actions request failed (${response.status})`);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  private async requestBuffer(pathname: string, maxBytes: number): Promise<Buffer> {
    this.assertConfigured();
    const token = this.config.getOrThrow<string>('GITHUB_ACTIONS_TOKEN');
    let response: Response;
    try {
      response = await fetch(`${this.apiBase}${pathname}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': this.apiVersion,
          'User-Agent': 'Dhoop-APK-Build-Service',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      this.logger.error('GitHub artifact request failed', error instanceof Error ? error.message : String(error));
      throw new ServiceUnavailableException('GitHub Actions artifact could not be downloaded');
    }
    if (!response.ok || !response.body) {
      this.logger.error(`GitHub artifact download returned ${response.status}`);
      throw new ServiceUnavailableException(`GitHub artifact download failed (${response.status})`);
    }
    const declaredLength = Number(response.headers.get('content-length') ?? 0);
    if (declaredLength > maxBytes) throw new ServiceUnavailableException('The GitHub artifact exceeds the configured limit');

    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ServiceUnavailableException('The GitHub artifact exceeds the configured limit');
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, total);
  }
}
