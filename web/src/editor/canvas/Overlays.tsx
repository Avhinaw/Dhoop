import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';
import { locateNode } from '@dhoop/schema';
import { beginResize } from '../drag/actions';
import { nodeRect } from '../drag/dom';
import { useDragStore } from '../drag/dragStore';
import type { Rect, ResizeHandle } from '../drag/geometry';
import { useEditorStore } from '../store';
import { useUiStore } from '../uiStore';
import { InlineEditor } from './InlineEditor';
import { SelectionToolbar } from './SelectionToolbar';

interface Measured {
  origin: { x: number; y: number };
  selected: Rect | null;
  hovered: Rect | null;
}

const same = (a: Measured, b: Measured): boolean => JSON.stringify(a) === JSON.stringify(b);

const HANDLES: { handle: ResizeHandle; style: React.CSSProperties; cursorClass: string }[] = [
  { handle: 'nw', style: { left: -5, top: -5 }, cursorClass: 'cursor-nwse-resize' },
  { handle: 'n', style: { left: '50%', top: -5, marginLeft: -5 }, cursorClass: 'cursor-ns-resize' },
  { handle: 'ne', style: { right: -5, top: -5 }, cursorClass: 'cursor-nesw-resize' },
  { handle: 'e', style: { right: -5, top: '50%', marginTop: -5 }, cursorClass: 'cursor-ew-resize' },
  { handle: 'se', style: { right: -5, bottom: -5 }, cursorClass: 'cursor-nwse-resize' },
  { handle: 's', style: { left: '50%', bottom: -5, marginLeft: -5 }, cursorClass: 'cursor-ns-resize' },
  { handle: 'sw', style: { left: -5, bottom: -5 }, cursorClass: 'cursor-nesw-resize' },
  { handle: 'w', style: { left: -5, top: '50%', marginTop: -5 }, cursorClass: 'cursor-ew-resize' },
];

const box = (r: Rect): React.CSSProperties => ({ left: r.x, top: r.y, width: r.width, height: r.height });

/** Everything drawn on top of the phone: hover, selection, handles, toolbar, drop indicator, inline editor. */
export function Overlays({ frameRef }: { frameRef: RefObject<HTMLDivElement | null> }) {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const hoveredId = useUiStore((s) => s.hoveredId);
  const editingId = useUiStore((s) => s.editingId);
  const mode = useUiStore((s) => s.mode);
  const canvasZoom = useUiStore((s) => s.canvasZoom) || 1;
  const dragging = useDragStore((s) => s.dragging);
  const target = useDragStore((s) => s.target);
  const targetArea = useDragStore((s) => s.area);
  const [m, setM] = useState<Measured>({ origin: { x: 0, y: 0 }, selected: null, hovered: null });

  const measure = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const o = frame.getBoundingClientRect();
    const z = useUiStore.getState().canvasZoom || 1;
    const rel = (id: string | null): Rect | null => {
      const r = id ? nodeRect(id) : undefined;
      return r
        ? {
            x: (r.x - o.x) / z,
            y: (r.y - o.y) / z,
            width: r.width / z,
            height: r.height / z,
          }
        : null;
    };
    const next = { origin: { x: o.x, y: o.y }, selected: rel(selectedId), hovered: rel(hoveredId) };
    setM((prev) => (same(prev, next) ? prev : next));
  }, [frameRef, selectedId, hoveredId, canvasZoom]);

  // Re-measure after every render: the tree or styles may have moved things.
  useLayoutEffect(() => {
    measure();
  });
  useLayoutEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const selectedNode = selectedId ? locateNode(project, selectedId)?.node : undefined;
  const showHandles = mode === 'advanced' && selectedNode?.style.position === 'absolute';

  return (
    <div className="pointer-events-none absolute inset-0" data-testid="overlays">
      {m.hovered && hoveredId !== selectedId && !dragging && (
        <div className="absolute rounded-[2px] border border-dashed border-orange-400" style={box(m.hovered)} />
      )}

      {m.selected && selectedId && selectedNode && (
        <>
          <div
            data-testid="selection-box"
            className="absolute rounded-[2px] border-2 border-orange-500"
            style={box(m.selected)}
          >
            {showHandles &&
              HANDLES.map(({ handle, style, cursorClass }) => (
                <div
                  key={handle}
                  data-keep-selection
                  role="presentation"
                  data-handle={handle}
                  className={`pointer-events-auto absolute h-2.5 w-2.5 rounded-sm border-2 border-orange-500 bg-white ${cursorClass}`}
                  style={style}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button === 0) beginResize({ x: e.clientX, y: e.clientY }, selectedId, handle);
                  }}
                />
              ))}
          </div>
          {!editingId && <SelectionToolbar nodeId={selectedId} rect={m.selected} />}
        </>
      )}

      {target && targetArea !== 'layers' && (
        <div
          data-testid="drop-indicator"
          data-kind={target.indicator.kind}
          className={
            target.indicator.kind === 'line'
              ? 'absolute z-30 rounded-full bg-orange-500'
              : 'absolute z-30 rounded-[2px] border-2 border-dashed border-orange-500 bg-orange-500/10'
          }
          style={box({
            x: (target.indicator.rect.x - m.origin.x) / canvasZoom,
            y: (target.indicator.rect.y - m.origin.y) / canvasZoom,
            width: target.indicator.rect.width / canvasZoom,
            height: target.indicator.rect.height / canvasZoom,
          })}
        />
      )}

      {editingId && m.selected && selectedId === editingId && <InlineEditor key={editingId} nodeId={editingId} rect={m.selected} />}
    </div>
  );
}
