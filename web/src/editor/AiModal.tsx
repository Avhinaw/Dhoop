import { useEffect, useMemo, useRef, useState } from 'react';
import { getComponent, locateNode } from '@dhoop/schema';
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { Segmented } from '../ui/primitives';
import { useLocomotiveScroll } from '../ui/useLocomotiveScroll';
import dhoopLogo from '../assets/Dhoop_logo.webp';
import {
  generateAiUi,
  getAiStatus,
  type AiGenerateResponse,
  type AiMessage,
  type AiMode,
  type AiStatusResponse,
} from './aiApi';
import { hasSavedSession } from './cloudApi';
import { prepareAiAppProject } from './operations';
import { useEditorStore } from './store';

interface AiChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: AiMode;
  model?: string;
  applied?: boolean;
  applyError?: string;
  response?: AiGenerateResponse;
}

const GENERATE_SUGGESTIONS = [
  'Create a modern login card with email, password inputs, and a primary sign in button',
  'Build a profile header with avatar, user name, bio text, and a 3-stat row',
  'Design a product card with image, title, price badge, and Add to Cart button',
];

const EDIT_SUGGESTIONS = [
  'Give this component rounded corners, soft padding, and a cleaner spacing gap',
  'Restyle with a dark surface background and vibrant orange accent button',
  'Add a concise subtitle text below the main heading',
];

const APP_SUGGESTIONS = [
  'Build a habit tracker app with Home, Habits, Stats, and Settings screens',
  'Create a fitness coaching app with Today, Workouts, Progress, and Profile screens',
  'Design a café ordering app with Menu, Dish Details, Cart, and Order Tracking screens',
];

export function AiModal({
  onClose,
  onOpenCloud,
  variant = 'modal',
  isOpen = true,
}: {
  onClose: () => void;
  onOpenCloud: () => void;
  variant?: 'modal' | 'sidebar';
  isOpen?: boolean;
}) {
  const isSidebar = variant === 'sidebar';
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const insertAiNode = useEditorStore((s) => s.insertAiNode);
  const applyAiOperations = useEditorStore((s) => s.applyAiOperations);
  const replaceProject = useEditorStore((s) => s.replaceProject);
  const undo = useEditorStore((s) => s.undo);

  const theme = project.theme ?? 'light';
  const signedIn = hasSavedSession();

  const [mode, setMode] = useState<AiMode>(selectedNodeId ? 'edit' : 'generate');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(signedIn);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [entries, setEntries] = useState<AiChatEntry[]>([]);
  const [contextOpen, setContextOpen] = useState(false);
  const contextStorageKey = `dhoop_ai_context_${project.name || 'default'}`;
  const [appContext, setAppContext] = useState<string>(() => {
    try {
      return window.localStorage.getItem(`dhoop_ai_context_${project.name || 'default'}`) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      setAppContext(window.localStorage.getItem(contextStorageKey) ?? '');
    } catch {
      setAppContext('');
    }
  }, [contextStorageKey]);

  const updateAppContext = (next: string) => {
    setAppContext(next);
    try {
      if (next.trim()) {
        window.localStorage.setItem(contextStorageKey, next);
      } else {
        window.localStorage.removeItem(contextStorageKey);
      }
    } catch {
      // ignore storage errors
    }
  };

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatLocoRef = useLocomotiveScroll(chatScrollRef, { enabled: isOpen, resizeDeps: [entries.length, loading] }, [isOpen]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 44), 180)}px`;
  }, [prompt]);

  useEffect(() => {
    if (isSidebar && isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 310);
      return () => window.clearTimeout(timer);
    }
  }, [isSidebar, isOpen]);

  const activeScreen = useMemo(
    () => project.screens.find((s) => s.id === activeScreenId) ?? project.screens[0],
    [project.screens, activeScreenId],
  );

  const selected = useMemo(
    () => (selectedNodeId ? locateNode(project, selectedNodeId) : undefined),
    [project, selectedNodeId],
  );

  const targetContainerType = useMemo(() => {
    if (selected) {
      if (getComponent(selected.node.type)?.acceptsChildren) return selected.node.type;
      if (selected.parent) return selected.parent.type;
    }
    return activeScreen?.root.type;
  }, [selected, activeScreen]);

  const editTargetNode = selected?.node ?? activeScreen?.root;

  useEffect(() => {
    if (!signedIn) {
      setStatusLoading(false);
      return;
    }
    let cancelled = false;
    setStatusLoading(true);
    setStatusError(null);
    getAiStatus()
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStatusError(err instanceof Error ? err.message : 'Failed to check AI status.');
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  useEffect(() => {
    if (entries.length === 0 && !loading) return;
    const el = chatScrollRef.current;
    if (el) {
      if (chatLocoRef.current) {
        chatLocoRef.current.resize();
        chatLocoRef.current.scrollTo(el.scrollHeight, { duration: 0.45 });
      } else if (typeof el.scrollTo === 'function') {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [entries.length, loading, chatLocoRef]);

  const submitPrompt = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? prompt).trim();
    if (!trimmed || loading) return;

    if (!signedIn) {
      setError('Sign in to use the AI Assistant.');
      return;
    }

    setError(null);
    if (!overridePrompt) setPrompt('');

    const effectiveMode: AiMode =
      mode === 'generate' &&
        (activeScreen?.root.children.length ?? 0) > 0 &&
        /^(remove|delete|drop|get rid of|take out|move|reorder|replace|rename|change|update|restyle|modify|hide|wire|connect|attach|make this)\b/i.test(
          trimmed,
        )
        ? 'edit'
        : mode;

    const userEntry: AiChatEntry = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      mode: effectiveMode,
    };

    const history: AiMessage[] = entries.slice(-10).map((e) => ({
      role: e.role,
      content: e.content,
    }));

    setEntries((prev) => [...prev, userEntry]);
    setLoading(true);

    try {
      const response = await generateAiUi({
        prompt: trimmed,
        mode: effectiveMode,
        theme: {
          mode: theme,
          ...(project.designTokens ? { designTokens: project.designTokens } : {}),
        },
        screenName: activeScreen?.name,
        screenIds: project.screens.map((s) => s.id),
        ...(activeScreen?.root
          ? { screenRoot: activeScreen.root as unknown as Record<string, unknown> }
          : {}),
        ...(selectedNodeId ? { selectedNodeId } : {}),
        ...(project.variables?.length
          ? { variables: project.variables as unknown as Array<Record<string, unknown>> }
          : {}),
        ...(project.apiRequests?.length
          ? {
            apiRequests: project.apiRequests.map((r) => ({
              id: r.id,
              name: r.name,
              method: r.method,
              screenId: r.screenId,
            })),
          }
          : {}),
        ...(appContext.trim() ? { appContext: appContext.trim() } : {}),
        ...(effectiveMode === 'generate' && targetContainerType
          ? { parentNodeType: targetContainerType }
          : {}),
        ...(effectiveMode === 'edit' && editTargetNode
          ? { selectedNode: editTargetNode as unknown as Record<string, unknown> }
          : {}),
        ...(history.length > 0 ? { history } : {}),
      });

      let applyResult: { ok: true } | { ok: false; error: string } = {
        ok: false,
        error: 'AI returned no applicable output.',
      };

      if (response.mode === 'app' && response.screens?.length) {
        try {
          replaceProject(prepareAiAppProject(project, response.screens));
          applyResult = { ok: true };
        } catch (err) {
          applyResult = { ok: false, error: err instanceof Error ? err.message : 'Could not apply generated screens.' };
        }
      } else if (response.mode === 'generate' && response.node) {
        applyResult = insertAiNode(response.node);
      } else if (response.mode === 'edit' && response.operations?.length) {
        applyResult = applyAiOperations(response.operations);
      }

      const assistantEntry: AiChatEntry = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.summary,
        mode: response.mode,
        model: response.model,
        applied: applyResult.ok,
        applyError: applyResult.ok ? undefined : applyResult.error,
        response,
      };
      setEntries((prev) => [...prev, assistantEntry]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleReapply = (entry: AiChatEntry) => {
    const res = entry.response;
    if (!res) return;
    let result: { ok: true } | { ok: false; error: string } = {
      ok: false,
      error: 'Nothing to apply.',
    };
    if (res.mode === 'app' && res.screens?.length) {
      try {
        replaceProject(prepareAiAppProject(project, res.screens));
        result = { ok: true };
      } catch (err) {
        result = { ok: false, error: err instanceof Error ? err.message : 'Could not apply generated screens.' };
      }
    } else if (res.mode === 'generate' && res.node) {
      result = insertAiNode(res.node);
    } else if (res.mode === 'edit' && res.operations?.length) {
      result = applyAiOperations(res.operations);
    }

    setEntries((prev) =>
      prev.map((item) =>
        item.id === entry.id
          ? { ...item, applied: result.ok, applyError: result.ok ? undefined : result.error }
          : item,
      ),
    );
  };

  const suggestions =
    mode === 'generate'
      ? GENERATE_SUGGESTIONS
      : mode === 'app'
        ? APP_SUGGESTIONS
        : EDIT_SUGGESTIONS;
  const aiDisabled = !signedIn || status?.enabled === false;

  const panelContent = (
    <div
      className={
        isSidebar
          ? 'flex h-full w-full flex-col overflow-hidden bg-white text-stone-900 dark:bg-stone-950 dark:text-stone-100'
          : 'flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-stone-900 shadow-2xl dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100'
      }
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 ${isSidebar ? 'px-3 py-2.5 lg:px-4 lg:py-3' : 'px-4 py-3 lg:px-5 lg:py-3.5'
          }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold leading-tight">Dhoop AI</h2>
          </div>
          {signedIn && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                statusLoading
                  ? 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                  : status?.enabled
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {statusLoading ? (
                <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-3 w-3" aria-hidden />
              )}
              {statusLoading ? 'Checking…' : status?.enabled ? 'Ready' : 'Offline'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEntries([]);
                setError(null);
              }}
              title="Clear conversation"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistant"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* Mode & Context Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/70 dark:border-stone-800 dark:bg-stone-900/60 ${isSidebar ? 'px-4 py-2.5' : 'px-5 py-2.5'
          }`}
      >
        <div className={isSidebar ? 'w-full' : 'w-72'}>
          <Segmented<AiMode>
            label="AI mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'generate', title: 'Generate new UI components', label: 'Generate' },
              { value: 'edit', title: 'Edit selected component or screen', label: 'Edit' },
              { value: 'app', title: 'Generate a full multi-screen app', label: 'Full App' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-600 dark:text-stone-300">
          {activeScreen && (
            <span className="rounded-md border border-stone-200 bg-white px-2 py-0.5 dark:border-stone-700 dark:bg-stone-800">
              Screen: <strong>{activeScreen.name}</strong>
            </span>
          )}
          {mode === 'generate' ? (
            <span className="rounded-md border border-stone-200 bg-white px-2 py-0.5 dark:border-stone-700 dark:bg-stone-800">
              Insert into: <strong>{targetContainerType ?? 'Screen'}</strong>
            </span>
          ) : (
            <span className="rounded-md border border-stone-200 bg-white px-2 py-0.5 dark:border-stone-700 dark:bg-stone-800">
              Target: <strong>{editTargetNode ? `${editTargetNode.type} (${editTargetNode.id})` : 'None'}</strong>
            </span>
          )}
          <button
            type="button"
            onClick={() => setContextOpen((prev) => !prev)}
            aria-expanded={contextOpen}
            title="Add optional app info, theme, or guidelines sent with every message"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium transition ${appContext.trim()
                ? 'border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-700 dark:bg-orange-950/40 dark:text-orange-300'
                : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300'
              }`}
          >
            <span>{appContext.trim() ? 'Context • On' : '+ Context'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible App Context Panel */}
      {contextOpen && (
        <div className="border-b border-stone-200 bg-stone-50/90 px-4 py-3 dark:border-stone-800 dark:bg-stone-900/80">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="dhoop-ai-app-context"
              className="text-[11px] font-semibold text-stone-700 dark:text-stone-200"
            >
              App Context <span className="font-normal text-stone-500">(optional, sent with every message)</span>
            </label>
            <div className="flex items-center gap-2">
              {appContext.trim() && (
                <button
                  type="button"
                  onClick={() => updateAppContext('')}
                  className="text-[11px] font-medium text-stone-500 transition hover:text-red-600"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setContextOpen(false)}
                className="text-[11px] font-semibold text-orange-600 transition hover:text-orange-700"
              >
                Done
              </button>
            </div>
          </div>
          <textarea
            id="dhoop-ai-app-context"
            rows={3}
            maxLength={2000}
            value={appContext}
            onChange={(e) => updateAppContext(e.target.value)}
            placeholder="Describe your app, brand/theme colors, audience, or rules (e.g. 'Fitness tracker app, dark slate theme with orange accents, keep copy concise')…"
            className="w-full resize-y rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
        </div>
      )}

      {/* Auth or Server Status Banner */}
      {!signedIn && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900">
          <span>Sign in to your cloud account to use the AI Assistant.</span>
          <button
            type="button"
            onClick={onOpenCloud}
            className="shrink-0 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-700"
          >
            Sign in
          </button>
        </div>
      )}

      {signedIn && status && !status.enabled && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900">
          AI assistant is not configured on the API server (missing <code>GEMINI_API_KEY</code>).
        </div>
      )}

      {statusError && (
        <div className="border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-700">
          {statusError}
        </div>
      )}

      {/* Chat / History Area */}
      <div
        ref={chatScrollRef}
        className="smooth-scroll min-h-[240px] flex-1 space-y-3 overflow-y-auto px-5 py-4"
      >
        {entries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-6 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
              <Wand2 className="h-5 w-5" aria-hidden />
            </div>
            <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
              {mode === 'generate'
                ? 'Describe a component or layout to build'
                : mode === 'app'
                  ? 'Describe a full multi-screen app to build'
                  : 'Describe how to modify the selected component'}
            </p>
            <p className="mt-1 max-w-md text-xs text-stone-500">
              {mode === 'generate'
                ? 'The generated component tree is validated against the Dhoop schema and inserted directly onto your canvas.'
                : mode === 'app'
                  ? 'AI will generate connected screens, navigation, and themed layouts for your project.'
                  : 'AI will patch props, styles, or child nodes on your target component.'}
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={aiDisabled || loading}
                  onClick={() => void submitPrompt(suggestion)}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-left text-xs text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/70 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${entry.role === 'user'
                  ? 'bg-orange-600 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100'
                  }`}
              >
                <p>{entry.content}</p>

                {entry.role === 'assistant' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-200/70 pt-2 text-[11px] dark:border-stone-700/70">
                    {entry.applied ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" aria-hidden />
                        Applied to canvas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-red-600">
                        <AlertCircle className="h-3 w-3" aria-hidden />
                        {entry.applyError ?? 'Not applied'}
                      </span>
                    )}

                    {entry.response && (
                      <button
                        type="button"
                        onClick={() => handleReapply(entry)}
                        className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200"
                      >
                        {entry.applied ? 'Apply again' : 'Retry apply'}
                      </button>
                    )}

                    {entry.applied && canUndo && (
                      <button
                        type="button"
                        onClick={undo}
                        className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200"
                      >
                        <Undo2 className="h-3 w-3" aria-hidden />
                        Undo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex justify-start" role="status" aria-live="polite">
            <div className="glass-loader-card w-full max-w-[85%] rounded-2xl px-4 py-3 text-xs text-stone-100">
              <div className="flex items-center gap-2.5">
                <img
                  src={dhoopLogo}
                  alt=""
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 rounded object-contain"
                />
                <span className="glass-loader-ring h-3.5 w-3.5 shrink-0 rounded-full" aria-hidden="true" />
                <span className="font-medium">
                  {mode === 'generate'
                    ? 'Generating component tree…'
                    : mode === 'app'
                      ? 'Generating multi-screen app…'
                      : 'Applying AI edits…'}
                </span>
              </div>
              <div className="glass-shimmer-track mt-2.5 h-1 w-full rounded-full" aria-hidden="true">
                <div className="glass-shimmer-bar rounded-full" />
              </div>
            </div>
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mx-5 mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="flex-1">{error}</span>
        </div>
      )}

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt();
        }}
        className="border-t border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-950"
      >
        <div className="flex items-end gap-1.5 rounded-2xl border border-stone-300 bg-white p-1.5 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 dark:border-stone-700 dark:bg-stone-900">
          <textarea
            ref={inputRef}
            rows={1}
            maxLength={4000}
            value={prompt}
            disabled={aiDisabled || loading}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submitPrompt();
              }
            }}
            placeholder={
              mode === 'generate'
                ? 'Describe the UI to generate (e.g., "A modern pricing card with 3 tiers")…'
                : mode === 'app'
                  ? 'Describe the app to build (e.g., "A habit tracker with daily streaks and stats")…'
                  : 'Describe the change to apply (e.g., "Make it rounded with a dark background")…'
            }
            className="glass-box-input min-h-[44px] max-h-[180px] flex-1 resize-none overflow-y-auto bg-transparent px-2.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:text-stone-100"
          />
          <button
            type="submit"
            disabled={aiDisabled || loading || !prompt.trim()}
            aria-label={mode === 'generate' ? 'Generate' : mode === 'app' ? 'Build App' : 'Apply'}
            title={mode === 'generate' ? 'Generate' : mode === 'app' ? 'Build App' : 'Apply'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
        </div>
      </form>
    </div>
  );

  if (isSidebar) {
    return (
      <div
        role="region"
        aria-label="AI Assistant"
        data-editor-theme={theme}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onClose();
        }}
        className="h-full w-full"
      >
        {panelContent}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Assistant"
      tabIndex={-1}
      data-editor-theme={theme}
      ref={(el) => {
        if (el && !el.contains(document.activeElement)) {
          inputRef.current?.focus({ preventScroll: true });
        }
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-xs sm:p-4"
    >
      {panelContent}
    </div>
  );
}
