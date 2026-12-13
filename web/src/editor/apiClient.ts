import type { ApiRequest } from '@dhoop/schema';
import { proxyProjectRequest } from './cloudApi';
import { useCloudStore } from './cloudStore';

const INPUT_TOKEN = /\{\{input:([^}]+)\}\}/g;
const SECRET_TOKEN = /\{\{secret:([A-Za-z_][A-Za-z0-9_]*)\}\}/;

function interpolate(value: string, inputs: Record<string, string>, encode: boolean): string {
  return value.replace(INPUT_TOKEN, (_match, id: string) => {
    const input = inputs[id] ?? '';
    return encode ? encodeURIComponent(input) : input;
  });
}

function resolveBody(value: unknown, inputs: Record<string, string>): unknown {
  if (typeof value === 'string') {
    const exact = /^\{\{input:([^}]+)\}\}$/.exec(value);
    if (exact) return inputs[exact[1] ?? ''] ?? '';
    return interpolate(value, inputs, false);
  }
  if (Array.isArray(value)) return value.map((item) => resolveBody(item, inputs));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, resolveBody(child, inputs)]),
    );
  }
  return value;
}

export async function executeApiRequest(request: ApiRequest, inputs: Record<string, string>): Promise<unknown> {
  const url = interpolate(request.url, inputs, true);
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('Enter a valid absolute URL, such as https://api.example.com/items');
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS API URLs are supported');
  }

  const headers = Object.fromEntries(
    Object.entries(request.headers).map(([key, value]) => [key, interpolate(value, inputs, false)]),
  );
  let body: string | undefined;
  if (request.method !== 'GET' && request.body?.trim()) {
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(request.body);
    } catch {
      throw new Error('Request body must be valid JSON');
    }
    if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) {
      headers['Content-Type'] = 'application/json';
    }
    body = JSON.stringify(resolveBody(parsedBody, inputs));
  }

  const usesSecret =
    SECRET_TOKEN.test(url) ||
    Object.values(headers).some((v) => SECRET_TOKEN.test(v)) ||
    (body !== undefined && SECRET_TOKEN.test(body));

  if (usesSecret) {
    const activeProject = useCloudStore.getState().activeProject;
    if (!activeProject) {
      throw new Error('Open or save a cloud project to use {{secret:...}} variables.');
    }
    const proxied = await proxyProjectRequest(activeProject.id, {
      url,
      method: request.method,
      headers,
      ...(body === undefined ? {} : { body }),
    });
    if (!proxied.ok) {
      throw new Error(`API returned HTTP ${proxied.status} ${proxied.statusText}`.trim());
    }
    return proxied.data;
  }

  let response: Response;
  try {
    response = await fetch(parsedUrl, {
      method: request.method,
      headers,
      ...(body === undefined ? {} : { body }),
    });
  } catch (error) {
    const details = error instanceof Error ? error.message : 'Network request failed';
    throw new Error(`Request failed. Check the URL, network, and API CORS settings. ${details}`);
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) throw new Error(`API returned HTTP ${response.status} ${response.statusText}`.trim());
  return data;
}

export function getApiValue(data: unknown, path: string): unknown {
  if (path === '' || path === '$') return data;
  const parts =
    path
      .replace(/^\$\.?/, '')
      .match(/(?:[^.[\]]+)|\[(?:\d+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\]/g) ?? [];
  return parts.reduce<unknown>((current, part) => {
    let key = part;
    if (part.startsWith('[')) {
      const segment = part.slice(1, -1);
      if (segment.startsWith('"')) {
        try {
          key = JSON.parse(segment) as string;
        } catch {
          key = segment.slice(1, -1);
        }
      } else if (segment.startsWith("'")) {
        key = segment.slice(1, -1).replace(/\\(['\\])/g, '$1');
      } else {
        key = segment;
      }
    }
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, data);
}

export function displayApiValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}
