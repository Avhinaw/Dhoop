import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Play, Save, Trash2 } from 'lucide-react';
import type { ApiRequest, Node } from '@dhoop/schema';
import { useEditorStore } from '../store';
import { executeApiRequest, displayApiValue } from '../apiClient';
import { useApiRuntimeStore } from '../apiRuntimeStore';
import { LoadingScreen } from '../../ui/LoadingScreen';

const API_BINDING_MIME = 'application/x-dhoop-api-binding';
const INPUT_TOKEN_MIME = 'application/x-dhoop-input-token';
const EMPTY_REQUESTS: readonly ApiRequest[] = [];

function nodesOfType(node: Node, type: string): Node[] {
  return [...(node.type === type ? [node] : []), ...node.children.flatMap((child) => nodesOfType(child, type))];
}

function childPath(parent: string, key: string | number): string {
  if (typeof key === 'number') return `${parent}[${key}]`;
  return /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;
}

export function DataPanel() {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const addApiRequest = useEditorStore((s) => s.addApiRequest);
  const updateApiRequest = useEditorStore((s) => s.updateApiRequest);
  const deleteApiRequest = useEditorStore((s) => s.deleteApiRequest);
  const requests = project.apiRequests ?? EMPTY_REQUESTS;
  const activeScreen = project.screens.find((screen) => screen.id === activeScreenId) ?? project.screens[0];
  const [draft, setDraft] = useState<ApiRequest | null>(() => requests[0] ?? null);
  const [headersText, setHeadersText] = useState(() => JSON.stringify(requests[0]?.headers ?? {}, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [selectedResponse, setSelectedResponse] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const response = useApiRuntimeStore((s) => s.responses[draft?.id ?? '']);
  const bindingMessage = useApiRuntimeStore((s) => s.bindingMessage);
  const hasResponse = draft ? Object.hasOwn(useApiRuntimeStore.getState().responses, draft.id) : false;
  const requestError = useApiRuntimeStore((s) => s.errors[draft?.id ?? '']);
  const loading = useApiRuntimeStore((s) => s.loading[draft?.id ?? ''] ?? false);
  const inputValues = useApiRuntimeStore((s) => s.inputValues);
  const isSaved = draft ? requests.some((request) => request.id === draft.id) : false;

  const triggerNodes = useMemo(() => {
    if (!draft) return [];
    const screen = project.screens.find((item) => item.id === draft.screenId);
    if (!screen) return [];
    return [...nodesOfType(screen.root, 'Button'), ...nodesOfType(screen.root, 'Pressable')];
  }, [draft?.screenId, project.screens]);
  const inputNodes = useMemo(() => {
    if (!draft) return [];
    const screen = project.screens.find((item) => item.id === draft.screenId);
    return screen ? nodesOfType(screen.root, 'TextInput') : [];
  }, [draft?.screenId, project.screens]);

  const createRequest = () => {
    if (!activeScreen) return;
    const request: ApiRequest = {
      id: `api-${crypto.randomUUID().slice(0, 8)}`,
      name: `Request ${requests.length + 1}`,
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts/1',
      headers: {},
      screenId: activeScreen.id,
      trigger: 'manual',
    };
    setDraft(request);
    setHeadersText('{}');
    setError(null);
    setSavedMessage(null);
    setSelectedResponse(null);
  };

  const selectRequest = (id: string) => {
    const request = requests.find((item) => item.id === id);
    setDraft(request ?? null);
    setHeadersText(JSON.stringify(request?.headers ?? {}, null, 2));
    setError(null);
    setSavedMessage(null);
    setSelectedResponse(null);
  };

  const updateDraft = <K extends keyof ApiRequest>(key: K, value: ApiRequest[K]) => {
    if (!draft) return;
    setDraft({ ...draft, [key]: value });
    setSavedMessage(null);
  };

  const save = () => {
    if (!draft) return;
    let headers: Record<string, string>;
    try {
      const parsed: unknown = JSON.parse(headersText || '{}');
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Headers must be a JSON object');
      }
      if (!Object.entries(parsed).every(([key, value]) => key.trim() !== '' && typeof value === 'string')) {
        throw new Error('Header names must be non-empty and values must be strings');
      }
      headers = parsed as Record<string, string>;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Headers must be valid JSON');
      return;
    }

    const next = { ...draft, headers };
    const result = isSaved ? updateApiRequest(next) : addApiRequest(next);
    setError(result.ok ? null : result.error);
    if (result.ok) {
      setDraft(next);
      setSavedMessage('Saved');
    }
  };

  const send = async () => {
    if (!draft) return;
    const runtime = useApiRuntimeStore.getState();
    runtime.setLoading(draft.id, true);
    setError(null);
    setSavedMessage(null);
    try {
      const result = await executeApiRequest(draft, runtime.inputValues);
      runtime.setResponse(draft.id, result);
      setSelectedResponse(null);
    } catch (reason) {
      runtime.setError(draft.id, reason instanceof Error ? reason.message : 'Request failed');
    }
  };

  const remove = () => {
    if (!draft || !isSaved) return;
    const result = deleteApiRequest(draft.id);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    useApiRuntimeStore.getState().clearRequest(draft.id);
    const next = requests.find((request) => request.id !== draft.id);
    setDraft(next ?? null);
    setHeadersText(JSON.stringify(next?.headers ?? {}, null, 2));
    setError(null);
    setSavedMessage(null);
  };

  const insertInputToken = (id: string) => {
    const token = `{{input:${id}}}`;
    const textarea = bodyRef.current;
    if (!textarea || !draft) {
      if (draft) updateDraft('body', `${draft.body ?? ''}${token}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const body = draft.body ?? '';
    updateDraft('body', `${body.slice(0, start)}${token}${body.slice(end)}`);
    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = start + token.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="space-y-4 p-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">API data</h2>
          <p className="mt-1 text-xs text-stone-500">Build requests and bind response fields.</p>
        </div>
        <button
          type="button"
          aria-label="Add API request"
          onClick={createRequest}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </header>

      {requests.length > 0 && (
        <label className="block text-xs font-medium text-stone-600">
          Request
          <select
            aria-label="API request"
            value={draft?.id ?? ''}
            onChange={(event) => selectRequest(event.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
          >
            {requests.map((request) => (
              <option key={request.id} value={request.id}>{request.name} · {request.method}</option>
            ))}
            {draft && !isSaved && <option value={draft.id}>{draft.name} · unsaved</option>}
          </select>
        </label>
      )}

      {!draft ? (
        <div className="rounded-xl border border-dashed border-stone-300 p-4 text-center">
          <p className="text-sm font-medium text-stone-700">No API requests yet</p>
          <p className="mt-1 text-xs text-stone-500">Create a request to inspect and bind live data.</p>
          <button type="button" onClick={createRequest} className="mt-3 rounded-lg bg-orange-600 px-3 py-2 text-xs font-medium text-white hover:bg-orange-700">
            Create request
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-xl border border-stone-200 p-3">
            <label className="block text-xs font-medium text-stone-600">
              Request name
              <input
                aria-label="Request name"
                value={draft.name}
                onChange={(event) => updateDraft('name', event.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
              />
            </label>
            <label className="block text-xs font-medium text-stone-600">
              Screen
              <select
                aria-label="Request screen"
                value={draft.screenId}
                onChange={(event) => {
                  setDraft({
                    ...draft,
                    screenId: event.target.value,
                    ...(draft.trigger === 'press' ? { triggerNodeId: undefined } : {}),
                  });
                  setSavedMessage(null);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
              >
                {project.screens.map((screen) => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-[7rem_1fr] gap-2">
              <label className="block text-xs font-medium text-stone-600">
                Method
                <select
                  aria-label="HTTP method"
                  value={draft.method}
                  onChange={(event) => updateDraft('method', event.target.value as ApiRequest['method'])}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm text-stone-900"
                >
                  {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <option key={method}>{method}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-stone-600">
                URL
                <input
                  aria-label="Request URL"
                  value={draft.url}
                  onChange={(event) => updateDraft('url', event.target.value)}
                  placeholder="https://api.example.com/items"
                  className="mt-1 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-stone-600">
              Headers (JSON)
              <textarea
                aria-label="Request headers"
                value={headersText}
                onChange={(event) => {
                  setHeadersText(event.target.value);
                  setSavedMessage(null);
                }}
                rows={3}
                className="mt-1 w-full resize-y rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-xs text-stone-900"
              />
            </label>

            <label className="block text-xs font-medium text-stone-600">
              JSON body
              <textarea
                ref={bodyRef}
                aria-label="Request body"
                value={draft.body ?? ''}
                onChange={(event) => updateDraft('body', event.target.value)}
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes(INPUT_TOKEN_MIME)) event.preventDefault();
                }}
                onDrop={(event) => {
                  const token = event.dataTransfer.getData(INPUT_TOKEN_MIME);
                  if (!token) return;
                  event.preventDefault();
                  insertInputToken(token);
                }}
                rows={5}
                placeholder={'{\n  "name": "{{input:node-id}}"\n}'}
                className="mt-1 w-full resize-y rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-xs text-stone-900"
              />
            </label>

            {inputNodes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-stone-500">Drag app inputs into the body</p>
                <div className="flex flex-wrap gap-1.5">
                  {inputNodes.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData(INPUT_TOKEN_MIME, node.id);
                        event.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => insertInputToken(node.id)}
                      className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] text-stone-600 hover:border-orange-300"
                    >
                      {String(node.props.placeholder || node.id)}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-stone-400">Tokens work in URLs, headers, and JSON string values.</p>
              </div>
            )}

            <label className="block text-xs font-medium text-stone-600">
              Run request
              <select
                aria-label="Request trigger"
                value={draft.trigger}
                onChange={(event) => {
                  const trigger = event.target.value as ApiRequest['trigger'];
                  setDraft({ ...draft, trigger, ...(trigger === 'press' ? {} : { triggerNodeId: undefined }) });
                  setSavedMessage(null);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
              >
                <option value="manual">Only when I test it</option>
                <option value="screenLoad">When screen opens</option>
                <option value="press">When a button is pressed</option>
              </select>
            </label>

            {draft.trigger === 'press' && (
              <label className="block text-xs font-medium text-stone-600">
                Button
                <select
                  aria-label="Request trigger button"
                  value={draft.triggerNodeId ?? ''}
                  onChange={(event) => updateDraft('triggerNodeId', event.target.value || undefined)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-900"
                >
                  <option value="">Select a button</option>
                  {triggerNodes.map((node) => (
                    <option key={node.id} value={node.id}>{String(node.props.title ?? node.id)}</option>
                  ))}
                </select>
              </label>
            )}

            <p className="rounded-lg bg-amber-50 p-2 text-[10px] leading-relaxed text-amber-800">
              Direct requests need API CORS support. Keys in headers are visible in the browser and exported app.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={save}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                <Save className="h-3.5 w-3.5" aria-hidden />
                {isSaved ? 'Save changes' : 'Save request'}
              </button>
              {isSaved && (
                <button
                  type="button"
                  aria-label="Delete API request"
                  onClick={remove}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-300 text-stone-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            {savedMessage && <p className="text-xs font-medium text-emerald-500">{savedMessage}</p>}
            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
          </div>

          <button
            type="button"
            onClick={() => void send()}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-60"
          >
            {loading ? (
              <span className="glass-loader-ring h-4 w-4 shrink-0 rounded-full" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden />
            )}
            {loading ? 'Sending…' : 'Send request'}
          </button>

          {loading && (
            <LoadingScreen variant="pill" title="Fetching API response…" className="w-full justify-center" />
          )}

          {requestError && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{requestError}</p>}
          {hasResponse && (
            <section aria-label="API response" className="min-w-0 rounded-xl border border-stone-200">
              <div className="flex items-center justify-between border-b border-stone-200 px-3 py-2">
                <h3 className="text-xs font-semibold text-stone-800">Response data</h3>
                <button
                  type="button"
                  onClick={() => setSelectedResponse(selectedResponse === '*' ? null : '*')}
                  className="text-[11px] text-stone-500 hover:text-stone-800"
                >
                  {selectedResponse === '*' ? 'Collapse all' : 'Expand all'}
                </button>
              </div>
              <p className="px-3 py-2 text-[10px] text-stone-500">Drag a value onto a compatible element on the canvas to bind it.</p>
              {bindingMessage && <p role="status" className="px-3 pb-2 text-[10px] text-stone-600">{bindingMessage}</p>}
              <div className="max-h-80 overflow-auto px-2 pb-2">
                <ResponseTree
                  value={response}
                  path="$"
                  requestId={draft.id}
                  expanded={selectedResponse}
                  onToggle={setSelectedResponse}
                />
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function ResponseTree({
  value,
  path,
  requestId,
  expanded,
  onToggle,
  depth = 0,
}: {
  value: unknown;
  path: string;
  requestId: string;
  expanded: string | null;
  onToggle: (path: string | null) => void;
  depth?: number;
}) {
  const entries = Array.isArray(value)
    ? value.map((child, index) => [String(index), child] as const)
    : value !== null && typeof value === 'object'
      ? Object.entries(value)
      : null;
  const isOpen = expanded === '*' || (expanded === null ? depth < 1 : expanded === path);

  if (!entries) {
    return (
      <div
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(API_BINDING_MIME, JSON.stringify({ requestId, path }));
          event.dataTransfer.effectAllowed = 'copy';
        }}
        className="flex cursor-grab items-center justify-between gap-2 rounded px-2 py-1 text-[11px] hover:bg-orange-50"
      >
        <span className="truncate font-mono text-stone-600">{path}</span>
        <span className="max-w-28 truncate text-stone-800">{displayApiValue(value)}</span>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => onToggle(isOpen ? null : path)}
        className="flex w-full items-center gap-1 rounded px-1 py-1 text-left text-[11px] text-stone-700 hover:bg-stone-100"
      >
        {isOpen ? <ChevronDown className="h-3 w-3" aria-hidden /> : <ChevronRight className="h-3 w-3" aria-hidden />}
        <span className="truncate font-mono">{path}</span>
        <span className="ml-auto shrink-0 text-stone-400">{Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`}</span>
      </button>
      {isOpen && (
        <div className="ml-2 border-l border-stone-200 pl-1">
          {entries.length === 0 ? (
            <p className="px-2 py-1 text-[10px] text-stone-400">Empty</p>
          ) : (
            entries.map(([key, child]) => {
              const nextPath = childPath(path, Array.isArray(value) ? Number(key) : key);
              return (
                <ResponseTree
                  key={nextPath}
                  value={child}
                  path={nextPath}
                  requestId={requestId}
                  expanded={expanded}
                  onToggle={onToggle}
                  depth={depth + 1}
                />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
