import { useState } from 'react';
import { ArrowDown, ArrowUp, BookmarkPlus, Check, Copy, GripVertical, Group, Move, Trash2, Undo2 } from 'lucide-react';
import { locateNode } from '@dhoop/schema';
import { beginFreeMove, beginTargetDrag } from '../drag/actions';
import { nodeRect } from '../drag/dom';
import type { Rect } from '../drag/geometry';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';
import { useUiStore } from '../uiStore';

const btn =
  'flex h-7 w-7 items-center justify-center rounded-md text-stone-200 transition enabled:hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-30';

/** Floating actions for the selected node. `rect` is relative to the canvas frame. */
export function SelectionToolbar({ nodeId, rect }: { nodeId: string; rect: Rect }) {
  const project = useEditorStore((s) => s.project);
  const store = useEditorStore.getState;
  const mode = useUiStore((s) => s.mode);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const [savedSymbol, setSavedSymbol] = useState(false);
  const found = locateNode(project, nodeId);
  if (!found) return null;

  const { node, parent, index } = found;
  const isRoot = parent === null;
  const absolute = node.style.position === 'absolute';
  const { label } = metaFor(node.type);
  const top = rect.y < 48 ? rect.y + rect.height + 6 : rect.y - 38;
  const left = Math.max(0, Math.min(rect.x, Math.max(0, viewportWidth - 260)));

  const makeFree = () => {
    const own = nodeRect(nodeId);
    const parentEl = parent ? nodeRect(parent.id) : undefined;
    if (!own || !parentEl) return;
    const z = useUiStore.getState().canvasZoom || 1;
    store().updateStyle(nodeId, {
      position: 'absolute',
      left: Math.round((own.x - parentEl.x) / z),
      top: Math.round((own.y - parentEl.y) / z),
      width: Math.round(own.width / z),
      height: Math.round(own.height / z),
    });
  };
  const backToFlow = () =>
    store().updateStyle(nodeId, { position: undefined, left: undefined, top: undefined, right: undefined, bottom: undefined });

  return (
    <div
      data-keep-selection
      role="toolbar"
      aria-label="Selection actions"
      className="pointer-events-auto absolute z-20 flex max-w-full flex-wrap items-center gap-0.5 rounded-lg bg-stone-900 px-1 py-1 shadow-lg"
      style={{ left, top }}
    >
      <span className="px-2 text-xs font-medium text-white">{isRoot ? 'Screen' : label}</span>
      {!isRoot && (
        <>
          <button
            type="button"
            aria-label="Drag to move"
            title="Drag to move"
            className={`${btn} cursor-grab`}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const start = { x: e.clientX, y: e.clientY };
              if (absolute) beginFreeMove(start, nodeId);
              else
                beginTargetDrag(start, {
                  dragging: { kind: 'move', nodeId },
                  label,
                  onDrop: (t) => store().moveNode(nodeId, t.parentId, t.index),
                });
            }}
          >
            <GripVertical className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" aria-label="Move up" title="Move up" className={btn} disabled={absolute || index === 0} onClick={() => store().moveNodeBy(nodeId, -1)}>
            <ArrowUp className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Move down"
            title="Move down"
            className={btn}
            disabled={absolute || index >= (parent?.children.length ?? 0) - 1}
            onClick={() => store().moveNodeBy(nodeId, 1)}
          >
            <ArrowDown className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" aria-label="Duplicate" title="Duplicate (Ctrl+D)" className={btn} onClick={() => store().duplicateNode(nodeId)}>
            <Copy className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" aria-label="Wrap in container" title="Wrap in container" className={btn} onClick={() => store().wrapNode(nodeId)}>
            <Group className="h-4 w-4" aria-hidden />
          </button>
          {mode === 'advanced' && (
            <button
              type="button"
              aria-label={absolute ? 'Back to flow' : 'Free position'}
              title={absolute ? 'Back to normal layout' : 'Position freely'}
              className={`${btn} ${absolute ? 'bg-orange-600 text-white' : ''}`}
              onClick={absolute ? backToFlow : makeFree}
            >
              {absolute ? <Undo2 className="h-4 w-4" aria-hidden /> : <Move className="h-4 w-4" aria-hidden />}
            </button>
          )}
          <button type="button" aria-label="Delete" title="Delete (Del)" className={`${btn} hover:text-red-300`} onClick={() => store().deleteNode(nodeId)}>
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Save as reusable component"
        title="Save as reusable component"
        className={btn}
        onClick={() => {
          store().saveAsSymbol(nodeId);
          setSavedSymbol(true);
          window.setTimeout(() => setSavedSymbol(false), 1200);
        }}
      >
        {savedSymbol ? <Check className="h-4 w-4 text-emerald-400" aria-hidden /> : <BookmarkPlus className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  );
}

