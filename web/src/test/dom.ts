import { EDITOR_ID_PREFIX, nodeIdFromDomId } from '@dhoop/renderer';
import type { Rect } from '../editor/drag/geometry';

/** jsdom has no PointerEvent; this one carries the coordinates the editor reads. */
export function installPointerEvent(): void {
  if (typeof window.PointerEvent !== 'undefined') return;
  class PolyfillPointerEvent extends MouseEvent {
    readonly pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  }
  Object.defineProperty(window, 'PointerEvent', { value: PolyfillPointerEvent, configurable: true });
}

const rectLike = (r: Rect): DOMRect =>
  ({ ...r, left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height, toJSON: () => r }) as unknown as DOMRect;

const ZERO: Rect = { x: 0, y: 0, width: 0, height: 0 };

/**
 * jsdom does no layout, so tests describe where each node is. Stubs getBoundingClientRect
 * for node elements and elementsFromPoint (innermost = smallest area first).
 * Returns a function that restores the originals.
 */
export function stubLayout(layout: Record<string, Rect>): () => void {
  const originalRect = Element.prototype.getBoundingClientRect;
  const originalFromPoint = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');

  const idOf = (el: Element): string | null => {
    const parent = el.parentElement;
    return parent && parent.firstElementChild === el ? nodeIdFromDomId(parent.id) : null;
  };

  Element.prototype.getBoundingClientRect = function (this: Element): DOMRect {
    const id = idOf(this);
    return rectLike((id !== null ? layout[id] : undefined) ?? ZERO);
  };

  document.elementsFromPoint = (x: number, y: number): Element[] =>
    [...document.querySelectorAll(`[id^="${EDITOR_ID_PREFIX}"]`)]
      .flatMap((wrapper) => {
        const el = wrapper.firstElementChild;
        const r = layout[nodeIdFromDomId(wrapper.id) ?? ''];
        return el && r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height
          ? [{ el, area: r.width * r.height }]
          : [];
      })
      .sort((a, b) => a.area - b.area)
      .map((h) => h.el);

  return () => {
    Element.prototype.getBoundingClientRect = originalRect;
    if (originalFromPoint) Object.defineProperty(document, 'elementsFromPoint', originalFromPoint);
    else Reflect.deleteProperty(document, 'elementsFromPoint');
  };
}

/** Where the sample project's nodes sit in the stubbed layout. */
export const SAMPLE_LAYOUT: Record<string, Rect> = {
  root: { x: 0, y: 0, width: 375, height: 812 },
  title: { x: 24, y: 300, width: 327, height: 34 },
  subtitle: { x: 24, y: 350, width: 327, height: 20 },
  cta: { x: 24, y: 386, width: 327, height: 36 },
};
