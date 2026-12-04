import type { ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';
import { getComponent, type Node } from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import { getRenderer } from './registry';
import { editorDomId, SELECTION_OUTLINE, type EditorOptions } from './selection';

// `contents` removes the wrapper's own box, so it can't change the node's layout.
const WRAPPER: ViewStyle = { display: 'contents' };

interface NodeRendererProps {
  node: Node;
  /** Pass in the editor to make nodes addressable and outline the selected one. */
  editor?: EditorOptions;
}

/** Walks the tree and renders each node via the registry. */
export function NodeRenderer({ node, editor }: NodeRendererProps): ReactElement {
  const element = renderNode(node, editor);
  if (!editor) return element;
  return (
    <View id={editorDomId(node.id)} style={WRAPPER}>
      {element}
    </View>
  );
}

function renderNode(node: Node, editor: EditorOptions | undefined): ReactElement {
  if (!getComponent(node.type)) {
    return <ErrorPlaceholder message={`Unknown component type "${node.type}"`} />;
  }
  const entry = getRenderer(node.type);
  if (!entry) {
    return <ErrorPlaceholder message={`No renderer for "${node.type}"`} />;
  }
  const children = node.children.map((child) => (
    <NodeRenderer key={child.id} node={child} editor={editor} />
  ));
  const style = editor?.selectedId === node.id ? { ...node.style, ...SELECTION_OUTLINE } : node.style;
  return entry.render(node.props, style, children);
}
