import type { ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';
import { getComponent, styleForTheme, type AppTheme, type Node } from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import { getRenderer } from './registry';
import { editorDomId, SELECTION_OUTLINE, type EditorOptions } from './selection';

// `contents` removes the wrapper's own box, so it can't change the node's layout.
const WRAPPER: ViewStyle = { display: 'contents' };

interface NodeRendererProps {
  node: Node;
  theme?: AppTheme;
  root?: boolean;
  /** Pass in the editor to make nodes addressable and outline the selected one. */
  editor?: EditorOptions;
}

/** Walks the tree and renders each node via the registry. */
export function NodeRenderer({ node, editor, theme = 'light', root = false }: NodeRendererProps): ReactElement {
  const element = renderNode(node, editor, theme, root);
  if (!editor) return element;
  return (
    <View id={editorDomId(node.id)} style={WRAPPER}>
      {element}
    </View>
  );
}

function renderNode(node: Node, editor: EditorOptions | undefined, theme: AppTheme, root: boolean): ReactElement {
  if (!getComponent(node.type)) {
    return <ErrorPlaceholder message={`Unknown component type "${node.type}"`} />;
  }
  const entry = getRenderer(node.type);
  if (!entry) {
    return <ErrorPlaceholder message={`No renderer for "${node.type}"`} />;
  }
  const children = node.children.map((child) => (
    <NodeRenderer key={child.id} node={child} editor={editor} theme={theme} />
  ));
  const themedStyle = styleForTheme(node.style, theme);
  if (root && theme === 'dark') themedStyle.backgroundColor ??= '#171717';
  if (node.type === 'Text' && theme === 'dark') themedStyle.color ??= '#fafaf9';
  if (node.type === 'Image' && !node.props.source && theme === 'dark') themedStyle.backgroundColor ??= '#292524';
  const style = editor?.selectedId === node.id ? { ...themedStyle, ...SELECTION_OUTLINE } : themedStyle;
  return entry.render(node.props, style, children, theme);
}
