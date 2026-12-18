// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, downloadProjectZip, exportProject, hasSavedSession, saveSession, type AuthTokens } from './cloudApi';
import { useCloudStore } from './cloudStore';

const session = (accessToken: string, refreshToken: string): AuthTokens => ({
  accessToken,
  refreshToken,
  expiresIn: 900,
  user: { id: 'user-1', email: 'ada@example.com', name: 'Ada', createdAt: '', updatedAt: '' },
});

beforeEach(() => {
  localStorage.clear();
  useCloudStore.getState().setUser(null);
  useCloudStore.getState().setActiveProject(null);
});

afterEach(() => vi.unstubAllGlobals());

describe('cloud API authentication', () => {
  it('rotates tokens after a 401 and retries with the new access token', async () => {
    saveSession(session('old-access', 'old-refresh'));
    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(session('new-access', 'new-refresh')), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest<{ ok: boolean }>('/users/me')).resolves.toEqual({ ok: true });

    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer old-access');
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/auth/refresh');
    expect(new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get('Authorization')).toBe('Bearer new-access');
    expect(localStorage.getItem('dhoop.auth.tokens')).toContain('new-refresh');
  });

  it('clears the session when token refresh is rejected', async () => {
    saveSession(session('expired-access', 'revoked-refresh'));
    useCloudStore.getState().setUser(session('expired-access', 'revoked-refresh').user);
    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response('{}', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/users/me')).rejects.toThrow('Your session expired');
    expect(hasSavedSession()).toBe(false);
    expect(useCloudStore.getState().user).toBeNull();
    expect(useCloudStore.getState().activeProject).toBeNull();
  });

  it('fetches multi-file project export and ZIP blob with auth', async () => {
    saveSession(session('valid-access', 'valid-refresh'));
    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ slug: 'demo-app', files: { 'App.tsx': '// app' } }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
          status: 200,
          headers: { 'content-type': 'application/zip' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(exportProject('proj-1')).resolves.toEqual({
      slug: 'demo-app',
      files: { 'App.tsx': '// app' },
    });
    const zipBlob = await downloadProjectZip('proj-1');
    expect(zipBlob.size).toBeGreaterThan(0);

    expect(fetchMock.mock.calls[0]?.[0]).toContain('/projects/proj-1/export');
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/projects/proj-1/export/zip');
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe('Bearer valid-access');
  });
});
