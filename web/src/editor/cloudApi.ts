import type { Project } from '@dhoop/schema';
import { useCloudStore } from './cloudStore';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'https://dhoop-39qn.onrender.com/api').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'dhoop.auth.tokens';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthUser;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  schemaVersion: number;
  revision: number;
  screenCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectData {
  schemaVersion: number;
  revision?: number;
  screens: Project['screens'];
  theme?: Project['theme'];
  apiRequests?: Project['apiRequests'];
  metadata?: Project['metadata'];
  designTokens?: Project['designTokens'];
  variables?: Project['variables'];
  navigation?: Project['navigation'];
  assets?: Project['assets'];
  customCode?: Project['customCode'];
  updatedAt?: string;
}

export interface ProjectVersion {
  id: string;
  label: string;
  revision: number;
  schemaVersion: number;
  createdAt: string;
}

export type FullProject = ProjectSummary & Omit<ProjectData, 'updatedAt' | 'revision'> & { revision: number; updatedAt: string };

export interface ProjectExport {
  slug: string;
  files: Record<string, string>;
}

export type BuildStatus = 'queued' | 'dispatching' | 'in_progress' | 'succeeded' | 'failed' | 'cancelled' | 'timed_out';

export interface BuildRecord {
  id: string;
  projectId: string;
  sourceMode: 'upload' | 'editor';
  status: BuildStatus;
  stage: string;
  errorInfo?: string;
  artifactFilename?: string;
  versionCode: number;
  versionName: string;
  createdAt: string;
  completedAt?: string;
}

function readTokens(): Pick<AuthTokens, 'accessToken' | 'refreshToken'> | null {
  const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      typeof (parsed as Record<string, unknown>).accessToken === 'string' &&
      typeof (parsed as Record<string, unknown>).refreshToken === 'string'
    ) {
      return parsed as Pick<AuthTokens, 'accessToken' | 'refreshToken'>;
    }
  } catch {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  return null;
}

export function hasSavedSession(): boolean {
  return readTokens() !== null;
}

export function getRefreshToken(): string | null {
  return readTokens()?.refreshToken ?? null;
}

export function saveSession(tokens: AuthTokens): void {
  localStorage.setItem(
    TOKEN_STORAGE_KEY,
    JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }),
  );
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

function expireSession(): void {
  clearSession();
  useCloudStore.getState().setUser(null);
  useCloudStore.getState().setActiveProject(null);
}

function errorMessage(payload: unknown, fallback: string): string {
  if (payload !== null && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string') return record.message;
    if (Array.isArray(record.message)) return record.message.map(String).join(', ');
    if (Array.isArray(record.errors)) {
      return record.errors
        .map((item) => {
          if (item !== null && typeof item === 'object') {
            const issue = item as Record<string, unknown>;
            return `${String(issue.path ?? '')}: ${String(issue.message ?? '')}`.trim();
          }
          return String(item);
        })
        .join('; ');
    }
  }
  return fallback;
}

let refreshInFlight: Promise<void> | null = null;

async function refreshSession(): Promise<void> {
  const tokens = readTokens();
  if (!tokens?.refreshToken) {
    expireSession();
    throw new Error('Your session expired. Please sign in again.');
  }
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });
      if (!response.ok) {
        expireSession();
        throw new Error('Your session expired. Please sign in again.');
      }
      const result = (await response.json()) as AuthTokens;
      saveSession(result);
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  await refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
    retryAuth?: boolean;
  } = {},
): Promise<T> {
  const { method = 'GET', body, auth = true, retryAuth = true } = options;
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (auth) {
    const tokens = readTokens();
    if (!tokens) throw new Error('Sign in to use cloud projects.');
    headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Network error';
    throw new Error(`Could not reach ${API_BASE_URL}. Check that the API is running and CORS allows this web app. ${reason}`);
  }

  if (response.status === 401 && auth && retryAuth) {
    await refreshSession();
    return apiRequest<T>(path, { ...options, retryAuth: false });
  }
  if (!response.ok) {
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = undefined;
    }
    throw new Error(errorMessage(payload, `API request failed (${response.status} ${response.statusText})`));
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function downloadBinary(path: string, authError: string, failurePrefix: string): Promise<Blob> {
  const tokens = readTokens();
  if (!tokens) throw new Error(authError);
  let response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${tokens.accessToken}` } });
  if (response.status === 401) {
    await refreshSession();
    const refreshed = readTokens();
    if (!refreshed) throw new Error('Your session expired. Please sign in again.');
    response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${refreshed.accessToken}` } });
  }
  if (!response.ok) {
    let payload: unknown;
    try { payload = await response.json(); } catch { payload = undefined; }
    throw new Error(errorMessage(payload, `${failurePrefix} (${response.status})`));
  }
  return response.blob();
}

/** Download an authenticated binary without exposing the access token in a URL. */
export function downloadBuild(buildId: string): Promise<Blob> {
  return downloadBinary(`/builds/${encodeURIComponent(buildId)}/download`, 'Sign in to download builds.', 'APK download failed');
}

export function exportProject(projectId: string): Promise<ProjectExport> {
  return apiRequest<ProjectExport>(`${projectPath(projectId)}/export`);
}

export function downloadProjectZip(projectId: string): Promise<Blob> {
  return downloadBinary(
    `${projectPath(projectId)}/export/zip`,
    'Sign in to export projects.',
    'Project export failed',
  );
}

export function listProjectSecrets(projectId: string): Promise<{ keys: string[] }> {
  return apiRequest<{ keys: string[] }>(`${projectPath(projectId)}/secrets`);
}

export function updateProjectSecrets(
  projectId: string,
  secrets: Record<string, string | null>,
): Promise<{ keys: string[] }> {
  return apiRequest<{ keys: string[] }>(`${projectPath(projectId)}/secrets`, {
    method: 'PUT',
    body: { secrets },
  });
}

export function proxyProjectRequest(
  projectId: string,
  payload: { url: string; method: string; headers?: Record<string, string>; body?: string },
): Promise<{ ok: boolean; status: number; statusText: string; data: unknown }> {
  return apiRequest<{ ok: boolean; status: number; statusText: string; data: unknown }>(
    `${projectPath(projectId)}/proxy`,
    { method: 'POST', body: payload },
  );
}

export function buildPath(buildId?: string): string {
  return buildId ? `/builds/${encodeURIComponent(buildId)}` : '/builds';
}

export function projectPath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}`;
}

export function versionPath(projectId: string, versionId?: string): string {
  const path = `${projectPath(projectId)}/versions`;
  return versionId ? `${path}/${encodeURIComponent(versionId)}` : path;
}
