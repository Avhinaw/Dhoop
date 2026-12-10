import { EDITOR_ID_PREFIX, editorDomId, nodeIdFromDomId } from '@dhoop/renderer';
import type { Rect } from './geometry';

const SELECTOR = `[id^="${EDITOR_ID_PREFIX}"]`;

/** The rendered element for a node (the editor wrapper itself has no box of its own). */
export function nodeElement(nodeId: string): Element | null {
  return document.getElementById(editorDomId(nodeId))?.firstElementChild ?? null;
}

export function toRect(r: DOMRect): Rect {
  return { x: r.x, y: r.y, width: r.width, height: r.height };
}

export function nodeRect(nodeId: string): Rect | undefined {
  const el = nodeElement(nodeId);
  return el ? toRect(el.getBoundingClientRect()) : undefined;
}

export function nodeIdFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const wrapper = target.closest(SELECTOR);
  return wrapper ? nodeIdFromDomId(wrapper.id) : null;
}

/** Node ids under a viewport point, innermost first. */
export function hitNodeIds(x: number, y: number): string[] {
  const ids: string[] = [];
  for (const el of document.elementsFromPoint?.(x, y) ?? []) {
    const id = nodeIdFromTarget(el);
    if (id !== null && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
