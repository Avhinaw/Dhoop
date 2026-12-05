import { useRef, type PointerEvent } from 'react';
import { NodeRenderer } from '@dhoop/renderer';
import { locateNode } from '@dhoop/schema';
import { PhoneFrame } from '../../PhoneFrame';
import { beginFreeMove, beginTargetDrag } from '../drag/actions';
import { nodeIdFromTarget } from '../drag/dom';
import { useDragStore } from '../drag/dragStore';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';
import { useUiStore } from '../uiStore';
import { ViewportControls } from '../ViewportControls';
import { ScreenTabs } from '../ScreenTabs';
import { inlineTextKey } from './InlineEditor';
import { Overlays } from './Overlays';

/** The phone canvas: select, drag to rearrange, double-click to edit text. */
export function Canvas() {
  const screen = useEditorStore((s) => s.project.screens.find((screen) => screen.id === s.activeScreenId));
  const theme = useEditorStore((s) => s.project.theme ?? 'light');
  const frameRef = useRef<HTMLDivElement>(null);
  const deviceType = useUiStore((s) => s.deviceType);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const viewportHeight = useUiStore((s) => s.viewportHeight);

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
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="z-10 shrink-0 border-b border-stone-200/70 bg-white/80 p-3">
        <ScreenTabs />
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
              >
                {screen ? <NodeRenderer node={screen.root} editor={{ selectedId: null }} theme={theme} root /> : <p>No screens</p>}
              </div>
            </PhoneFrame>
            <Overlays frameRef={frameRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
