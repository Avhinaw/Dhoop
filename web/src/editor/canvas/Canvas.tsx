import { useEffect, useMemo, useRef, type DragEvent, type PointerEvent } from 'react';
import { ArrowLeft, Maximize2, Pencil, Play, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { NodeRenderer } from '@dhoop/renderer';
import { actionConditionMatches, locateNode, type ApiDataBinding, type ApiRequest, type LogicAction } from '@dhoop/schema';
import { PhoneFrame } from '../../PhoneFrame';
import { beginFreeMove, beginTargetDrag } from '../drag/actions';
import { nodeIdFromTarget } from '../drag/dom';
import { useDragStore } from '../drag/dragStore';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';
import { useUiStore } from '../uiStore';
import { executeApiRequest } from '../apiClient';
import { useApiRuntimeStore } from '../apiRuntimeStore';
import { ViewportControls } from '../ViewportControls';
import { useLocomotiveScroll } from '../../ui/useLocomotiveScroll';
import { inlineTextKey } from './InlineEditor';
import { Overlays } from './Overlays';

const EMPTY_API_REQUESTS: ApiRequest[] = [];

function apiValue(data: unknown, path: string): unknown {
  if (path === '' || path === '$') return data;
  const parts = path.replace(/^\$\.?/, '').match(/(?:[^.[\]]+)|\[(?:\d+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\]/g) ?? [];
  return parts.reduce<unknown>((current, part) => {
    const key = part.startsWith('[') ? part.slice(1, -1).replace(/^['"]|['"]$/g, '') : part;
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, data);
}

function isApiDataBinding(value: unknown): value is ApiDataBinding {
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return typeof record.requestId === 'string' && typeof record.path === 'string';
}

/** The phone canvas: select, drag to rearrange, double-click to edit text. */
export function Canvas() {
  const screen = useEditorStore((s) => s.project.screens.find((screen) => screen.id === s.activeScreenId));
  const screens = useEditorStore((s) => s.project.screens);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const apiRequests = useEditorStore((s) => s.project.apiRequests ?? EMPTY_API_REQUESTS);
  const editorTheme = useEditorStore((s) => s.project.theme ?? 'light');
  const designTokens = useEditorStore((s) => s.project.designTokens);
  const navigation = useEditorStore((s) => s.project.navigation);
  const projectVariables = useEditorStore((s) => s.project.variables);
  const apiData = useApiRuntimeStore((s) => s.responses);
  const rawVariables = useApiRuntimeStore((s) => s.variableValues);
  const variables = useMemo(() => {
    if (!projectVariables?.length) return rawVariables;
    const seeded: Record<string, unknown> = {};
    for (const v of projectVariables) {
      if (v.initialValue !== undefined) seeded[v.id] = v.initialValue;
    }
    return { ...seeded, ...rawVariables };
  }, [projectVariables, rawVariables]);
  const inputValues = useApiRuntimeStore((s) => s.inputValues);
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const playEventsScrollRef = useRef<HTMLUListElement>(null);
  const deviceType = useUiStore((s) => s.deviceType);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const viewportHeight = useUiStore((s) => s.viewportHeight);
  const canvasZoom = useUiStore((s) => s.canvasZoom);
  const autoFit = useUiStore((s) => s.autoFit);
  const setCanvasZoom = useUiStore((s) => s.setCanvasZoom);
  const fitCanvasZoom = useUiStore((s) => s.fitCanvasZoom);
  const previewMode = useUiStore((s) => s.previewMode);
  const playHistory = useUiStore((s) => s.playHistory);
  const playEvents = useUiStore((s) => s.playEvents);
  const playToast = useUiStore((s) => s.playToast);
  const isPlay = previewMode === 'play';

  useLocomotiveScroll(
    scrollAreaRef,
    { resizeDeps: [viewportWidth, viewportHeight, canvasZoom, previewMode] },
    [previewMode],
  );
  useLocomotiveScroll(
    playEventsScrollRef,
    { enabled: isPlay && playEvents.length > 0, resizeDeps: [playEvents.length] },
    [isPlay, playEvents.length > 0],
  );

  useEffect(() => {
    apiRequests
      .filter((request) => request.screenId === activeScreenId && request.trigger === 'screenLoad')
      .forEach((request) => void runRequest(request));
  }, [activeScreenId, apiRequests]);

  const onApiPress = (nodeId: string) => {
    const state = useEditorStore.getState();
    state.project.apiRequests
      ?.filter(
        (request) =>
          request.screenId === state.activeScreenId &&
          request.trigger === 'press' &&
          request.triggerNodeId === nodeId,
      )
      .forEach((request) => void runRequest(request));
  };

  const navigateInPlay = (targetScreenId: string) => {
    const state = useEditorStore.getState();
    const targetScreen = state.project.screens.find((s) => s.id === targetScreenId);
    if (!targetScreen) return;
    state.setActiveScreen(targetScreenId);
    const ui = useUiStore.getState();
    ui.pushPlayHistory(targetScreenId);
    ui.logPlayEvent(`Navigated to "${targetScreen.name}"`);
  };

  const onNodePress = (nodeId: string) => {
    const state = useEditorStore.getState();
    const node = locateNode(state.project, nodeId)?.node;
    if (!node) return;
    const runtime = useApiRuntimeStore.getState();
    const ui = useUiStore.getState();

    if (typeof node.props.navigateTo === 'string' && node.props.navigateTo) {
      navigateInPlay(node.props.navigateTo);
    }

    const actions = [
      ...(node.actions ?? []).filter((action) => action.trigger === 'onPress'),
      ...(node.conditionalBehaviors ?? [])
        .filter((behavior) => {
          const actual = behavior.condition.inputNodeId
            ? runtime.inputValues[behavior.condition.inputNodeId]
            : behavior.condition.variableId
              ? (variables[behavior.condition.variableId] ?? runtime.variableValues[behavior.condition.variableId])
              : behavior.condition.requestId
                ? apiValue(runtime.responses[behavior.condition.requestId], behavior.condition.path ?? '$')
                : undefined;
          return actionConditionMatches(behavior.condition, actual);
        })
        .flatMap((behavior) => behavior.actions.filter((action) => action.trigger === 'onPress')),
    ];
    if (actions.length === 0) {
      onApiPress(nodeId);
      return;
    }
    actions.forEach((action) => {
      void runLogicAction(action);
    });
    if (ui.previewMode === 'play' && typeof node.props.title === 'string') {
      ui.logPlayEvent(`Tapped "${node.props.title}"`);
    }
  };

  const runLogicAction = async (action: LogicAction) => {
    const state = useEditorStore.getState();
    const runtime = useApiRuntimeStore.getState();
    const ui = useUiStore.getState();
    if (action.type === 'wait') {
      const ms = action.delayMs ?? 1000;
      if (ui.previewMode === 'play') ui.logPlayEvent(`Wait ${ms}ms`);
      await new Promise((resolve) => setTimeout(resolve, ms));
    } else if (action.type === 'setVisibility' && action.targetNodeId) {
      const visible = action.visible ?? true;
      runtime.setInputValue(`__visible:${action.targetNodeId}`, String(visible));
      runtime.setVariableValue(`__visible:${action.targetNodeId}`, visible);
      if (ui.previewMode === 'play') ui.logPlayEvent(`${visible ? 'Show' : 'Hide'} ${action.targetNodeId}`);
    } else if (action.type === 'navigate' && action.screenId) {
      navigateInPlay(action.screenId);
    } else if (action.type === 'apiRequest' && action.requestId) {
      const request = state.project.apiRequests?.find((item) => item.id === action.requestId);
      if (request) {
        ui.logPlayEvent(`API ${request.method} "${request.name}"`);
        const ok = await runRequest(request);
        if (ok && action.screenId) navigateInPlay(action.screenId);
        else if (!ok && action.message) {
          useApiRuntimeStore.getState().setBindingMessage(action.message);
          if (ui.previewMode === 'play') ui.setPlayToast(action.message);
        }
      }
    } else if (action.type === 'setVariable' && action.variableId) {
      const val = action.value === undefined ? '' : action.value;
      const variableDef = state.project.variables?.find((v) => v.id === action.variableId);
      runtime.setVariableValue(action.variableId, val, variableDef?.scope === 'persistent');
      if (ui.previewMode === 'play') ui.logPlayEvent(`Set ${action.variableId} = "${String(val)}"`);
    } else if (action.type === 'toggleVariable' && action.variableId) {
      const variableDef = state.project.variables?.find((v) => v.id === action.variableId);
      const current = runtime.variableValues[action.variableId] ?? variableDef?.initialValue ?? false;
      const next = !Boolean(current);
      runtime.setVariableValue(action.variableId, next, variableDef?.scope === 'persistent');
      if (ui.previewMode === 'play') ui.logPlayEvent(`Toggle ${action.variableId} → ${String(next)}`);
    } else if ((action.type === 'incrementVariable' || action.type === 'decrementVariable') && action.variableId) {
      const variableDef = state.project.variables?.find((v) => v.id === action.variableId);
      const current = Number(runtime.variableValues[action.variableId] ?? variableDef?.initialValue ?? 0) || 0;
      const step = typeof action.value === 'number' ? action.value : Number(action.value ?? 1) || 1;
      const next = action.type === 'incrementVariable' ? current + step : current - step;
      runtime.setVariableValue(action.variableId, next, variableDef?.scope === 'persistent');
      if (ui.previewMode === 'play') ui.logPlayEvent(`${action.type === 'incrementVariable' ? 'Increment' : 'Decrement'} ${action.variableId} → ${next}`);
    } else if (action.type === 'showMessage') {
      const msg = action.message ?? 'Logic action completed';
      runtime.setBindingMessage(msg);
      if (ui.previewMode === 'play') {
        ui.setPlayToast(msg);
        ui.logPlayEvent(`Alert: "${msg}"`);
      }
    }
  };

  const onBindingDrop = (event: DragEvent<HTMLDivElement>) => {
    const mime = 'application/x-dhoop-api-binding';
    if (!event.dataTransfer.types.includes(mime)) return;
    event.preventDefault();
    const targetId = nodeIdFromTarget(event.target);
    if (!targetId) return;
    let value: unknown;
    try {
      value = JSON.parse(event.dataTransfer.getData(mime));
    } catch {
      useApiRuntimeStore.getState().setBindingMessage('Could not read the dragged API value.');
      return;
    }
    if (!isApiDataBinding(value)) {
      useApiRuntimeStore.getState().setBindingMessage('Could not read the dragged API value.');
      return;
    }
    const binding = value;
    const node = locateNode(useEditorStore.getState().project, targetId)?.node;
    const property = node?.type === 'Text' ? 'text' : node?.type === 'Image' ? 'source' : node?.type === 'FlatList' ? 'items' : null;
    if (!property) {
      useApiRuntimeStore.getState().setBindingMessage('Drop API values on Text, Image, or FlatList elements.');
      return;
    }
    const result = useEditorStore.getState().bindApiData(targetId, property, binding);
    useApiRuntimeStore
      .getState()
      .setBindingMessage(result.ok ? `Bound ${binding.path} to ${node?.type}.` : result.error);
  };

  const onSurfaceDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      e.preventDefault();
    }
    const id = nodeIdFromTarget(e.target);
    if (!id) return;
    const store = useEditorStore.getState();
    store.selectNode(id);
    const found = locateNode(store.project, id);
    if (!found?.parent) return; // a screen's root can be selected but not dragged

    const start = { x: e.clientX, y: e.clientY };
    if (found.node.style.position === 'absolute') {
      beginFreeMove(start, id);
    } else {
      beginTargetDrag(start, {
        dragging: { kind: 'move', nodeId: id },
        label: metaFor(found.node.type).label,
        onDrop: (t) => useEditorStore.getState().moveNode(id, t.parentId, t.index),
      });
    }
  };

  const onSurfaceDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const id = nodeIdFromTarget(e.target);
    const node = id ? locateNode(useEditorStore.getState().project, id)?.node : undefined;
    if (node && inlineTextKey(node.type)) useUiStore.getState().setEditing(node.id);
  };

  const onSurfaceMove = (e: PointerEvent<HTMLDivElement>) => {
    if (useDragStore.getState().dragging) return;
    useUiStore.getState().setHovered(nodeIdFromTarget(e.target));
  };

  const handlePlayBack = () => {
    const prevId = useUiStore.getState().popPlayHistory();
    if (prevId) {
      useEditorStore.getState().setActiveScreen(prevId);
      useUiStore.getState().logPlayEvent('Navigated back');
    }
  };

  const handlePlayRestart = () => {
    const state = useEditorStore.getState();
    const startId = state.project.navigation?.initialScreenId ?? state.project.screens[0]?.id ?? '';
    if (startId) state.setActiveScreen(startId);
    useApiRuntimeStore.getState().reset();
    useUiStore.getState().clearPlaySession(startId);
  };

  const computeFitZoom = () => {
    const area = scrollAreaRef.current;
    if (!area || area.clientHeight <= 0 || area.clientWidth <= 0) return null;
    const availableH = Math.max(240, area.clientHeight - 48);
    const availableW = Math.max(240, area.clientWidth - 48);
    const phoneTotalH = viewportHeight + 64;
    const phoneTotalW = viewportWidth + 32;
    return Math.min(availableH / phoneTotalH, availableW / phoneTotalW, 1);
  };

  const handleFitToScreen = () => {
    const ratio = computeFitZoom();
    fitCanvasZoom(ratio ?? 0.7);
  };

  useEffect(() => {
    if (!autoFit) return;
    const applyFit = () => {
      const ratio = computeFitZoom();
      if (ratio !== null) fitCanvasZoom(ratio);
    };
    applyFit();
    const area = scrollAreaRef.current;
    if (!area || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(applyFit);
    observer.observe(area);
    return () => observer.disconnect();
  }, [autoFit, viewportWidth, viewportHeight, previewMode]);

  return (
    <div data-editor-theme={editorTheme} className="relative flex min-h-0 flex-1 flex-col">
      <div data-entrance="structure" className="z-10 shrink-0 border-b border-stone-200/70 bg-white/80 p-3">
        {isPlay ? (
          <div className="glass-playbar flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white/95 px-3 py-1.5 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="glass-play-badge inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <Play className="h-2.5 w-2.5 fill-current" aria-hidden />
                Interactive Play
              </span>
              <button
                type="button"
                onClick={handlePlayBack}
                disabled={playHistory.length <= 1}
                className="glass-play-btn inline-flex h-7 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                Back
              </button>
              <button
                type="button"
                onClick={handlePlayRestart}
                className="glass-play-btn inline-flex h-7 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                title="Restart from initial screen"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Restart
              </button>
              <span className="ml-1 text-[11px] text-stone-500">
                Screen: <strong className="font-medium text-stone-800">{screen?.name ?? 'None'}</strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="glass-play-zoom flex items-center gap-0.5 rounded-lg border border-stone-200 bg-white px-1 py-0.5">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setCanvasZoom(canvasZoom - 0.1)}
                  disabled={canvasZoom <= 0.4}
                  className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasZoom(1)}
                  className="min-w-9 text-center font-mono text-[11px] font-medium text-stone-700"
                >
                  {Math.round(canvasZoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setCanvasZoom(canvasZoom + 0.1)}
                  disabled={canvasZoom >= 1.5}
                  className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Fit phone to screen"
                  onClick={handleFitToScreen}
                  className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100"
                >
                  <Maximize2 className="h-3 w-3" /> Fit
                </button>
              </div>
              <button
                type="button"
                onClick={() => useUiStore.getState().setPreviewMode('edit')}
                className="glass-play-exit inline-flex h-7 items-center gap-1.5 rounded-lg bg-stone-900 px-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
              >
                <Pencil className="h-3 w-3" aria-hidden />
                Back to Edit
              </button>
            </div>
          </div>
        ) : (
          <ViewportControls onFit={handleFitToScreen} />
        )}
      </div>
      <div
        ref={scrollAreaRef}
        className="canvas-bg smooth-scroll relative min-h-0 flex-1 overflow-auto"
        // Clicking the backdrop (not the phone or its overlays) clears the selection.
        onPointerDown={(e) => {
          if (isPlay) return;
          if (e.target instanceof Element && !e.target.closest('[data-keep-selection]')) {
            useEditorStore.getState().selectNode(null);
          }
        }}
      >
        <div className="flex min-h-full min-w-full w-max items-start justify-center gap-6 px-6 py-6">
          <div data-entrance="phone">
            <div
              ref={frameRef}
              className="relative"
              style={
                canvasZoom === 1
                  ? undefined
                  : {
                    transform: `scale(${canvasZoom})`,
                    transformOrigin: 'top center',
                  }
              }
            >
            <PhoneFrame width={viewportWidth} height={viewportHeight} deviceType={deviceType}>
              <div
                data-keep-selection
                className="canvas-surface relative flex flex-1 flex-col"
                onPointerDownCapture={isPlay ? undefined : onSurfaceDown}
                onClickCapture={isPlay ? undefined : (e) => e.preventDefault()}
                onDoubleClick={isPlay ? undefined : onSurfaceDoubleClick}
                onPointerMove={isPlay ? undefined : onSurfaceMove}
                onPointerLeave={isPlay ? undefined : () => useUiStore.getState().setHovered(null)}
                onDragOver={
                  isPlay
                    ? undefined
                    : (event) => {
                      if (event.dataTransfer.types.includes('application/x-dhoop-api-binding')) event.preventDefault();
                    }
                }
                onDrop={isPlay ? undefined : onBindingDrop}
              >
                {screen ? (
                  <NodeRenderer
                    node={screen.root}
                    editor={isPlay ? undefined : { selectedId: null }}
                    theme="light"
                    designTokens={designTokens}
                    viewport={deviceType}
                    root
                    runtime={{
                      apiData,
                      variables,
                      inputValues,
                      onInputChange: isPlay
                        ? (nodeId, value) => {
                            useApiRuntimeStore.getState().setInputValue(nodeId, value);
                            const target = locateNode(useEditorStore.getState().project, nodeId)?.node;
                            const label = String(target?.props.label ?? target?.props.placeholder ?? target?.type ?? nodeId);
                            useUiStore.getState().logPlayEvent(`${label} → "${value}"`);
                          }
                        : () => {},
                      onApiPress: isPlay ? onApiPress : () => {},
                      onNodePress: isPlay ? onNodePress : undefined,
                    }}
                  />
                ) : (
                  <p>No screens</p>
                )}
                {isPlay && navigation?.mode === 'tabs' && screens.length > 1 && (
                  <nav
                    aria-label="App tab bar"
                    className="flex shrink-0 items-center justify-around border-t border-stone-200 bg-white/95 px-2 py-2"
                  >
                    {screens.slice(0, 5).map((scr) => {
                      const active = scr.id === activeScreenId;
                      return (
                        <button
                          key={scr.id}
                          type="button"
                          onClick={() => navigateInPlay(scr.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${active ? 'bg-orange-50 text-orange-600' : 'text-stone-500 hover:text-stone-900'
                            }`}
                        >
                          {scr.name}
                        </button>
                      );
                    })}
                  </nav>
                )}
                {isPlay && playToast && (
                  <div
                    role="status"
                    className="absolute inset-x-4 bottom-4 z-50 flex items-center justify-between gap-2 rounded-xl bg-stone-900/95 px-3.5 py-2.5 text-xs text-white shadow-lg"
                  >
                    <span>{playToast}</span>
                    <button
                      type="button"
                      aria-label="Dismiss toast"
                      onClick={() => useUiStore.getState().setPlayToast(null)}
                      className="rounded p-0.5 text-stone-300 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </PhoneFrame>
            {!isPlay && <Overlays frameRef={frameRef} />}
            </div>
          </div>
          {isPlay && (
            <aside
              aria-label="Play activity log"
              className="w-64 shrink-0 rounded-2xl border border-stone-200 bg-white/95 p-3 shadow-sm"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-800">Live Activity</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                  {playEvents.length}
                </span>
              </div>
              {playEvents.length === 0 ? (
                <p className="text-[11px] leading-relaxed text-stone-500">
                  Interact with buttons, inputs, and switches on the phone to see live events.
                </p>
              ) : (
                <ul ref={playEventsScrollRef} className="smooth-scroll max-h-96 space-y-1.5 overflow-y-auto">
                  {playEvents.map((ev) => (
                    <li key={ev.id} className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px]">
                      <span className="mr-1.5 font-mono text-[10px] text-stone-400">{ev.time}</span>
                      <span className="text-stone-700">{ev.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

async function runRequest(request: ApiRequest) {
  const runtime = useApiRuntimeStore.getState();
  runtime.setLoading(request.id, true);
  try {
    const response = await executeApiRequest(request, runtime.inputValues);
    useApiRuntimeStore.getState().setResponse(request.id, response);
    return true;
  } catch (error) {
    useApiRuntimeStore.getState().setError(
      request.id,
      error instanceof Error ? error.message : 'API request failed',
    );
    return false;
  }
}
