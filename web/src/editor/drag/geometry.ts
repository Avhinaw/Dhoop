import { getComponent, isSelfOrDescendant, locateNode, type Node, type Project } from '@dhoop/schema';

export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  width: number;
  height: number;
}

/** What is being dragged. A block is a ready-made subtree. */
export type Dragging = { kind: 'new'; type: string } | { kind: 'block' } | { kind: 'move'; nodeId: string };

export type Indicator = { kind: 'line'; rect: Rect } | { kind: 'inside'; rect: Rect };

export interface DropTarget {
  parentId: string;
  /** Position among the parent's children once the dragged node (if any) is removed. */
  index: number;
  indicator: Indicator;
}

/** Within this distance of a container's edge, a drop lands beside it instead of inside it. */
const EDGE = 8;
const LINE = 3;

const isRow = (node: Node): boolean => node.style.flexDirection === 'row' || node.style.flexDirection === 'row-reverse';
const inFlow = (node: Node): boolean => node.style.position !== 'absolute';

function distanceToEdge(p: Point, r: Rect): number {
  return Math.min(p.x - r.x, r.x + r.width - p.x, p.y - r.y, r.y + r.height - p.y);
}

/** A thin bar on the leading (`before`) or trailing edge of `r`, across the parent's main axis. */
function lineAt(r: Rect, row: boolean, before: boolean): Rect {
  return row
    ? { x: (before ? r.x : r.x + r.width) - LINE / 2, y: r.y, width: LINE, height: r.height }
    : { x: r.x, y: (before ? r.y : r.y + r.height) - LINE / 2, width: r.width, height: LINE };
}

export interface ResolveDropArgs {
  project: Project;
  point: Point;
  /** Node ids under the pointer, innermost first. */
  hitIds: readonly string[];
  rectOf: (nodeId: string) => Rect | undefined;
  dragging: Dragging;
}

/** Works out where a drop at `point` would land, or null if nowhere valid. Pure: no DOM access. */
export function resolveDrop({ project, point, hitIds, rectOf, dragging }: ResolveDropArgs): DropTarget | null {
  const moving = dragging.kind === 'move' ? locateNode(project, dragging.nodeId)?.node : undefined;
  // A node can't be dropped into itself, so ignore it and everything inside it.
  const targetId = hitIds.find((id) => !moving || !isSelfOrDescendant(moving, id));
  if (!targetId) return null;

  const found = locateNode(project, targetId);
  const rect = rectOf(targetId);
  if (!found || !rect) return null;

  const isContainer = getComponent(found.node.type)?.acceptsChildren ?? false;
  const besideTarget = !isContainer || (found.parent !== null && distanceToEdge(point, rect) < EDGE);

  if (besideTarget) {
    if (!found.parent) return null;
    const siblings = found.parent.children.filter((c) => c.id !== moving?.id);
    const row = isRow(found.parent);
    const before = row ? point.x < rect.x + rect.width / 2 : point.y < rect.y + rect.height / 2;
    const at = siblings.findIndex((c) => c.id === targetId);
    return {
      parentId: found.parent.id,
      index: before ? at : at + 1,
      indicator: { kind: 'line', rect: lineAt(rect, row, before) },
    };
  }

  // Inside a container: find the first in-flow child the pointer is before.
  const children = found.node.children.filter((c) => c.id !== moving?.id);
  const row = isRow(found.node);
  const coordinate = row ? point.x : point.y;
  let lastFlow: { index: number; rect: Rect } | undefined;

  for (const [i, child] of children.entries()) {
    if (!inFlow(child)) continue;
    const childRect = rectOf(child.id);
    if (!childRect) continue;
    const middle = row ? childRect.x + childRect.width / 2 : childRect.y + childRect.height / 2;
    if (coordinate < middle) {
      return {
        parentId: found.node.id,
        index: i,
        indicator: { kind: 'line', rect: lineAt(childRect, row, true) },
      };
    }
    lastFlow = { index: i, rect: childRect };
  }

  if (!lastFlow) {
    return { parentId: found.node.id, index: children.length, indicator: { kind: 'inside', rect } };
  }
  return {
    parentId: found.node.id,
    index: lastFlow.index + 1,
    indicator: { kind: 'line', rect: lineAt(lastFlow.rect, row, false) },
  };
}

/** Resolves before/after/inside drop positions for the compact Layers tree. */
export function resolveLayerDrop(
  project: Project,
  targetId: string,
  point: Point,
  rect: Rect,
  dragging: Dragging,
): DropTarget | null {
  const moving = dragging.kind === 'move' ? locateNode(project, dragging.nodeId)?.node : undefined;
  if (moving && isSelfOrDescendant(moving, targetId)) return null;

  const found = locateNode(project, targetId);
  if (!found) return null;
  const ratio = rect.height > 0 ? (point.y - rect.y) / rect.height : 0.5;
  const canContain = getComponent(found.node.type)?.acceptsChildren === true;

  if (canContain && ratio >= 0.25 && ratio <= 0.75) {
    const children = found.node.children.filter((child) => child.id !== moving?.id);
    return {
      parentId: found.node.id,
      index: children.length,
      indicator: { kind: 'inside', rect },
    };
  }

  if (!found.parent) return null;
  const siblings = found.parent.children.filter((child) => child.id !== moving?.id);
  const targetIndex = siblings.findIndex((child) => child.id === targetId);
  if (targetIndex < 0) return null;
  const before = ratio < 0.5;
  const edgeY = before ? rect.y : rect.y + rect.height;

  return {
    parentId: found.parent.id,
    index: before ? targetIndex : targetIndex + 1,
    indicator: {
      kind: 'line',
      rect: { x: rect.x, y: edgeY - LINE / 2, width: rect.width, height: LINE },
    },
  };
}

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const MIN_SIZE = 16;

/** The box after dragging `handle` by (dx, dy); the opposite edge stays put. */
export function resizeBox(box: Box, handle: ResizeHandle, dx: number, dy: number): Box {
  let { left, top, width, height } = box;
  if (handle.includes('e')) width = Math.max(MIN_SIZE, box.width + dx);
  if (handle.includes('s')) height = Math.max(MIN_SIZE, box.height + dy);
  if (handle.includes('w')) {
    width = Math.max(MIN_SIZE, box.width - dx);
    left = box.left + (box.width - width);
  }
  if (handle.includes('n')) {
    height = Math.max(MIN_SIZE, box.height - dy);
    top = box.top + (box.height - height);
  }
  return { left: Math.round(left), top: Math.round(top), width: Math.round(width), height: Math.round(height) };
}
