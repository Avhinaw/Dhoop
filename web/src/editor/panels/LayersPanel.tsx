import { useState } from 'react';
import { BookmarkPlus } from 'lucide-react';
import type { Node } from '@dhoop/schema';
import { beginTargetDrag } from '../drag/actions';
import { useDragStore } from '../drag/dragStore';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';

export function LayersPanel() {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const root = project.screens.find((screen) => screen.id === activeScreenId)?.root;
  const target = useDragStore((s) => (s.area === 'layers' ? s.target : null));

  if (!root) return <p className="p-4 text-sm text-stone-500">No screens</p>;
  return (
    <div className="relative overflow-x-hidden">
      <p className="px-3 pb-2 pt-3 text-xs leading-relaxed text-stone-400">
        Drag layers to reorder or nest them. From Add, drag an element onto a container on the canvas to add it inside.
      </p>
      <ul role="tree" aria-label="Layers" className="p-2">
        <Row node={root} depth={0} />
      </ul>
      {target && (
        <div
          data-testid="layer-drop-indicator"
          data-kind={target.indicator.kind}
          className={
            target.indicator.kind === 'line'
              ? 'pointer-events-none fixed z-50 rounded-full bg-orange-500'
              : 'pointer-events-none fixed z-50 rounded-lg border-2 border-dashed border-orange-500 bg-orange-500/15'
          }
          style={{
            left: target.indicator.rect.x,
            top: target.indicator.rect.y,
            width: target.indicator.rect.width,
            height: target.indicator.rect.height,
          }}
        />
      )}
    </div>
  );
}

function Row({ node, depth }: { node: Node; depth: number }) {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selected = useEditorStore((s) => s.selectedNodeId === node.id);
  const selectNode = useEditorStore((s) => s.selectNode);
  const moveNode = useEditorStore((s) => s.moveNode);
  const saveAsSymbol = useEditorStore((s) => s.saveAsSymbol);
  const [error, setError] = useState<string | null>(null);
  const { label, icon: Icon } = metaFor(node.type);
  const rootId = project.screens.find((screen) => screen.id === activeScreenId)?.root.id;

  return (
    <li role="treeitem" aria-selected={selected}>
      <div
        data-layer-id={node.id}
        className={`flex min-w-0 items-center rounded-lg px-1 ${
          selected ? 'bg-orange-100 font-medium text-orange-900' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        <button
          type="button"
          aria-label={`Select ${label} ${node.id}`}
          onClick={() => selectNode(node.id)}
          onPointerDown={(event) => {
            if (event.button !== 0 || node.id === rootId) return;
            beginTargetDrag(
              { x: event.clientX, y: event.clientY },
              {
                dragging: { kind: 'move', nodeId: node.id },
                label,
                onDrop: (target) => {
                  selectNode(node.id);
                  const result = moveNode(node.id, target.parentId, target.index);
                  setError(result.ok ? null : result.error);
                },
                onClick: () => selectNode(node.id),
              },
            );
          }}
          style={{ paddingLeft: 8 + depth * 14 }}
          className={`flex min-w-0 flex-1 touch-none items-center gap-2 py-1.5 pr-2 text-left text-sm ${
            node.id === rootId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
          <span className="shrink-0">{label}</span>
          <span className="truncate font-mono text-[10px] text-stone-400">{node.id}</span>
        </button>
        <button
          type="button"
          aria-label={`Save ${label} ${node.id} as component`}
          title="Save as reusable component"
          onClick={() => saveAsSymbol(node.id)}
          className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-400 opacity-70 transition hover:bg-white/10 hover:text-orange-500 hover:opacity-100"
        >
          <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      {error && (
        <p role="alert" className="pl-2 text-[11px] text-red-600">
          {error}
        </p>
      )}
      {node.children.length > 0 && (
        <ul role="group">
          {node.children.map((child) => (
            <Row key={child.id} node={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}
