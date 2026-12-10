import { useEffect, useRef, type DragEvent, type PointerEvent } from 'react';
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
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const apiRequests = useEditorStore((s) => s.project.apiRequests ?? EMPTY_API_REQUESTS);
  const editorTheme = useEditorStore((s) => s.project.theme ?? 'light');
  const apiData = useApiRuntimeStore((s) => s.responses);
  const inputValues = useApiRuntimeStore((s) => s.inputValues);
  const frameRef = useRef<HTMLDivElement>(null);
  const deviceType = useUiStore((s) => s.deviceType);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const viewportHeight = useUiStore((s) => s.viewportHeight);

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

  const onNodePress = (nodeId: string) => {
    const state = useEditorStore.getState();
    const node = locateNode(state.project, nodeId)?.node;
    if (!node) return;
    const runtime = useApiRuntimeStore.getState();
    const actions = [
      ...(node.actions ?? []).filter((action) => action.trigger === 'onPress'),
      ...(node.conditionalBehaviors ?? [])
        .filter((behavior) => actionConditionMatches(behavior.condition, apiValue(runtime.responses[behavior.condition.requestId], behavior.condition.path)))
        .flatMap((behavior) => behavior.actions.filter((action) => action.trigger === 'onPress')),
    ];
    if (actions.length === 0) {
      onApiPress(nodeId);
      return;
    }
    actions.forEach((action) => runLogicAction(action));
  };

  const runLogicAction = (action: LogicAction) => {
    const state = useEditorStore.getState();
    const runtime = useApiRuntimeStore.getState();
    if (action.type === 'navigate' && action.screenId) state.setActiveScreen(action.screenId);
    else if (action.type === 'apiRequest' && action.requestId) {
      const request = state.project.apiRequests?.find((item) => item.id === action.requestId);
      if (request)
        void runRequest(request).then((ok) => {
          if (ok && action.screenId) useEditorStore.getState().setActiveScreen(action.screenId);
          else if (!ok && action.message) useApiRuntimeStore.getState().setBindingMessage(action.message);
        });
    } else if (action.type === 'setVariable' && action.variableId) {
      runtime.setInputValue(action.variableId, action.value === undefined ? '' : String(action.value));
    } else if (action.type === 'showMessage') {
      runtime.setBindingMessage(action.message ?? 'Logic action completed');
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

  return (
    <div data-editor-theme={editorTheme} className="relative flex min-h-0 flex-1 flex-col">
      <div className="z-10 shrink-0 border-b border-stone-200/70 bg-white/80 p-3">
        <ViewportControls />
      </div>
      <div
        className="canvas-bg relative min-h-0 flex-1 overflow-auto"
        // Clicking the backdrop (not the phone or its overlays) clears the selection.
        onPointerDown={(e) => {
          if (e.target instanceof Element && !e.target.closest('[data-keep-selection]')) {
            useEditorStore.getState().selectNode(null);
          }
        }}
      >
        <div className="flex min-h-full min-w-full w-max items-start justify-center px-6 py-6">
          <div ref={frameRef} className="relative">
            <PhoneFrame width={viewportWidth} height={viewportHeight} deviceType={deviceType}>
              <div
                data-keep-selection
                className="canvas-surface flex flex-1 flex-col"
                onPointerDownCapture={onSurfaceDown}
                onDoubleClick={onSurfaceDoubleClick}
                onPointerMove={onSurfaceMove}
                onPointerLeave={() => useUiStore.getState().setHovered(null)}
                onDragOver={(event) => {
                  if (event.dataTransfer.types.includes('application/x-dhoop-api-binding')) event.preventDefault();
                }}
                onDrop={onBindingDrop}
              >
                {screen ? (
                  <NodeRenderer
                    node={screen.root}
                    editor={{ selectedId: null }}
                    theme="light"
                    root
                    runtime={{
                      apiData,
                      inputValues,
                      onInputChange: (nodeId, value) => useApiRuntimeStore.getState().setInputValue(nodeId, value),
                      onApiPress,
                      onNodePress,
                    }}
                  />
                ) : (
                  <p>No screens</p>
                )}
              </div>
            </PhoneFrame>
            <Overlays frameRef={frameRef} />
          </div>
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
