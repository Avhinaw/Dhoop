import type { Point } from './geometry';

const DRAG_THRESHOLD = 4;

interface TrackOptions {
  onDragStart: (point: Point) => void;
  onDragMove: (point: Point, start: Point) => void;
  /** `cancelled` is true for Escape or a lost pointer. */
  onDragEnd: (point: Point, start: Point, cancelled: boolean) => void;
  /** Fires when the pointer is released without having moved past the threshold. */
  onClick?: () => void;
}

/**
 * Follows the pointer from a pointerdown until release, telling the caller whether
 * it turned into a drag. Listeners live on `window` so the drag survives leaving the element.
 */
export function trackPointer(start: Point, opts: TrackOptions): void {
  let dragging = false;
  let last = start;

  const finish = (cancelled: boolean) => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKey);
    if (dragging) opts.onDragEnd(last, start, cancelled);
    else if (!cancelled) opts.onClick?.();
  };

  const onMove = (e: PointerEvent) => {
    last = { x: e.clientX, y: e.clientY };
    if (!dragging) {
      if (Math.hypot(last.x - start.x, last.y - start.y) < DRAG_THRESHOLD) return;
      dragging = true;
      opts.onDragStart(start);
    }
    opts.onDragMove(last, start);
  };
  const onUp = (e: PointerEvent) => {
    last = { x: e.clientX, y: e.clientY };
    finish(false);
  };
  const onCancel = () => finish(true);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') finish(true);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey);
}
