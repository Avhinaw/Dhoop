import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiRequest } from '@dhoop/schema';
import { displayApiValue, executeApiRequest, getApiValue } from './apiClient';

const request: ApiRequest = {
  id: 'users',
  name: 'Users',
  method: 'POST',
  url: 'https://api.example.test/users/{{input:user-id}}',
  headers: { Authorization: 'Bearer {{input:user-id}}' },
  body: '{"name":"{{input:user-id}}","empty":"{{input:missing}}"}',
  screenId: 'home',
  trigger: 'manual',
};

afterEach(() => vi.unstubAllGlobals());

describe('executeApiRequest', () => {
  it('interpolates inputs into URLs, headers, and JSON request bodies', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async () => new Response('{"ok":true}', { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(executeApiRequest(request, { 'user-id': 'Ada Lovelace' })).resolves.toEqual({ ok: true });

    const call = fetchMock.mock.calls[0];
    const url = call?.[0];
    if (!(url instanceof URL)) throw new Error('Expected fetch to receive a parsed URL');
    expect(url).toBeInstanceOf(URL);
    expect(url.href).toBe('https://api.example.test/users/Ada%20Lovelace');
    expect(call?.[1]).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer Ada Lovelace', 'Content-Type': 'application/json' },
      body: '{"name":"Ada Lovelace","empty":""}',
    });
  });

  it('rejects invalid URLs, invalid JSON bodies, and unsuccessful HTTP responses', async () => {
    await expect(executeApiRequest({ ...request, url: 'file:///etc/passwd' }, {})).rejects.toThrow('Only HTTP and HTTPS');
    await expect(executeApiRequest({ ...request, body: '{' }, {})).rejects.toThrow('valid JSON');

    vi.stubGlobal('fetch', vi.fn(async () => new Response('not found', { status: 404, statusText: 'Not Found' })));
    await expect(executeApiRequest(request, {})).rejects.toThrow('HTTP 404 Not Found');
  });
});

describe('API values', () => {
  it('resolves dot and bracket paths and renders structured data', () => {
    const data = { items: [{ 'display.name': 'Ada', 'quote"name': 'Grace' }] };
    expect(getApiValue(data, '$.items[0]["display.name"]')).toBe('Ada');
    expect(getApiValue(data, '$.items[0]["quote\\"name"]')).toBe('Grace');
    expect(getApiValue(data, '$.missing.value')).toBeUndefined();
    expect(displayApiValue({ ok: true })).toBe('{"ok":true}');
  });
});
