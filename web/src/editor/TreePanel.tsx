import type { Node } from '@dhoop/schema';
import { useEditorStore } from './store';

export function TreePanel() {
  const root = useEditorStore((s) => s.project.screens.find((screen) => screen.id === s.activeScreenId)?.root);
  if (!root) return <p className="text-sm text-neutral-500">No screens</p>;
  return (
    <ul role="tree" aria-label="Component tree">
      <TreeRow node={root} depth={0} />
    </ul>
  );
}

function TreeRow({ node, depth }: { node: Node; depth: number }) {
  const selected = useEditorStore((s) => s.selectedNodeId === node.id);
  const selectNode = useEditorStore((s) => s.selectNode);
  return (
    <li role="treeitem" aria-selected={selected}>
      <button
        type="button"
        onClick={() => selectNode(node.id)}
        style={{ paddingLeft: 8 + depth * 14 }}
        className={`flex w-full items-baseline gap-2 rounded py-1 pr-2 text-left text-sm hover:bg-neutral-200 ${
          selected ? 'bg-blue-100 font-medium text-blue-900' : 'text-neutral-800'
        }`}
      >
        {node.type}{' '}
        <span className="truncate font-mono text-xs text-neutral-500">{node.id}</span>
      </button>
      {node.children.length > 0 && (
        <ul role="group">
          {node.children.map((child) => (
            <TreeRow key={child.id} node={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}
