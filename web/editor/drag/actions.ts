import { locateNode } from '@dhoop/schema';
import { useEditorStore } from '../store';
import { useDragStore } from './dragStore';
import { hitNodeIds, nodeRect } from './dom';
import {
  resolveDrop,
  resolveLayerDrop,
  resizeBox,
  type Dragging,
  type DropTarget,
  type Point,
  type ResizeHandle,
} from './geometry';
import { trackPointer } from './track';

function targetAt(point: Point, dragging: Dragging): { target: DropTarget | null; area: 'canvas' | 'layers' | null } {
  const layerRow = document.elementFromPoint?.(point.x, point.y)?.closest<HTMLElement>('[data-layer-id]');
  const layerId = layerRow?.dataset.layerId;
  if (layerRow && layerId) {
    const rect = layerRow.getBoundingClientRect();
    return {
      target: resolveLayerDrop(
        useEditorStore.getState().project,
        layerId,
        point,
        { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        dragging,
      ),
      area: 'layers',
    };
  }

  const target = resolveDrop({
    project: useEditorStore.getState().project,
    point,
    hitIds: hitNodeIds(point.x, point.y),
    rectOf: nodeRect,
    dragging,
  });
  return { target, area: target ? 'canvas' : null };
}

interface TargetDragOptions {
  dragging: Dragging;
  /** Text on the ghost that follows the pointer. */
  label: string;
  onDrop: (target: DropTarget) => void;
  /** Called instead of a drop when the pointer never moved (a plain click). */
  onClick?: () => void;
}

/** Drag something onto the canvas (or within it) and drop it where the indicator shows. */
export function beginTargetDrag(start: Point, opts: TargetDragOptions): void {
  const drag = useDragStore.getState();
  trackPointer(start, {
    onDragStart: (p) => drag.start(opts.dragging, opts.label, p),
    onDragMove: (p) => {
      const { target, area } = targetAt(p, opts.dragging);
      drag.move(p, target, area);
    },
    onDragEnd: (_p, _s, cancelled) => {
      const target = useDragStore.getState().target;
      drag.end();
      if (!cancelled && target) opts.onDrop(target);
    },
    onClick: opts.onClick,
  });
}

interface BoxStart {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Current box of an absolutely positioned node, falling back to what is on screen. */
function startBox(nodeId: string): BoxStart | null {
  const { project } = useEditorStore.getState();
  const node = locateNode(project, nodeId)?.node;
  const rect = nodeRect(nodeId);
  if (!node || !rect) return null;
  return {
    left: node.style.left ?? 0,
    top: node.style.top ?? 0,
    width: typeof node.style.width === 'number' ? node.style.width : Math.round(rect.width),
    height: typeof node.style.height === 'number' ? node.style.height : Math.round(rect.height),
  };
}

/** Free-form drag: moves an absolutely positioned node by changing left/top. One undo step. */
export function beginFreeMove(start: Point, nodeId: string): void {
  const store = useEditorStore.getState();
  let box: BoxStart | null = null;
  trackPointer(start, {
    onDragStart: () => {
      box = startBox(nodeId);
      store.beginGesture();
    },
    onDragMove: (p) => {
      if (!box) return;
      store.updateStyle(nodeId, { left: Math.round(box.left + p.x - start.x), top: Math.round(box.top + p.y - start.y) });
    },
    onDragEnd: () => store.endGesture(),
  });
}

/** Free-form resize from a handle. One undo step. */
export function beginResize(start: Point, nodeId: string, handle: ResizeHandle): void {
  const store = useEditorStore.getState();
  let box: BoxStart | null = null;
  trackPointer(start, {
    onDragStart: () => {
      box = startBox(nodeId);
      store.beginGesture();
    },
    onDragMove: (p) => {
      if (!box) return;
      store.updateStyle(nodeId, { ...resizeBox(box, handle, p.x - start.x, p.y - start.y) });
    },
    onDragEnd: () => store.endGesture(),
  });
}
