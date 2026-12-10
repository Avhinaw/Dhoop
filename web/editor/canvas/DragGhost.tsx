import { useDragStore } from '../drag/dragStore';

/** Small label that follows the pointer while dragging. */
export function DragGhost() {
  const dragging = useDragStore((s) => s.dragging);
  const point = useDragStore((s) => s.point);
  const label = useDragStore((s) => s.label);
  const valid = useDragStore((s) => s.target !== null);
  if (!dragging || !point) return null;
  return (
    <div
      data-testid="drag-ghost"
      className={`pointer-events-none fixed z-50 rounded-lg px-2.5 py-1 text-xs font-medium text-white shadow-lg ${
        valid ? 'bg-orange-600' : 'bg-stone-500'
      }`}
      style={{ left: point.x + 14, top: point.y + 14 }}
    >
      {label}
    </div>
  );
}
