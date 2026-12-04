import type { Node } from '@dhoop/schema';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';

export function LayersPanel() {
  const root = useEditorStore((s) => s.project.screens[0]?.root);
  if (!root) return <p className="p-4 text-sm text-stone-500">No screens</p>;
  return (
    <ul role="tree" aria-label="Layers" className="p-2">
      <Row node={root} depth={0} />
    </ul>
  );
}

function Row({ node, depth }: { node: Node; depth: number }) {
  const selected = useEditorStore((s) => s.selectedNodeId === node.id);
  const selectNode = useEditorStore((s) => s.selectNode);
  const { label, icon: Icon } = metaFor(node.type);
  return (
    <li role="treeitem" aria-selected={selected}>
      <button
        type="button"
        onClick={() => selectNode(node.id)}
        style={{ paddingLeft: 8 + depth * 14 }}
        className={`flex w-full items-center gap-2 rounded-lg py-1.5 pr-2 text-left text-sm ${
          selected ? 'bg-orange-100 font-medium text-orange-900' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
        {label}{' '}
        <span className="truncate font-mono text-xs text-stone-400">{node.id}</span>
      </button>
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
