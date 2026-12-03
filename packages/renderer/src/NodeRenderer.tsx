import type { ReactElement } from 'react';
import { getComponent, type Node } from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import { getRenderer } from './registry';

/** Walks the tree and renders each node via the registry. */
export function NodeRenderer({ node }: { node: Node }): ReactElement {
  if (!getComponent(node.type)) {
    return <ErrorPlaceholder message={`Unknown component type "${node.type}"`} />;
  }
  const entry = getRenderer(node.type);
  if (!entry) {
    return <ErrorPlaceholder message={`No renderer for "${node.type}"`} />;
  }
  const children = node.children.map((child) => <NodeRenderer key={child.id} node={child} />);
  return entry.render(node.props, node.style, children);
}
