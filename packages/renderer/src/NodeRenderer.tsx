import type { ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';
import { evaluateApiCondition, getComponent, styleForTheme, type AppTheme, type Node } from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import { getRenderer } from './registry';
import { editorDomId, SELECTION_OUTLINE, type EditorOptions } from './selection';
import type { RendererRuntime } from './define';

// `contents` removes the wrapper's own box, so it can't change the node's layout.
const WRAPPER: ViewStyle = { display: 'contents' };

interface NodeRendererProps {
  node: Node;
  theme?: AppTheme;
  root?: boolean;
  /** Pass in the editor to make nodes addressable and outline the selected one. */
  editor?: EditorOptions;
  runtime?: RendererRuntime;
}

const EMPTY_RUNTIME: RendererRuntime = {
  apiData: {},
  inputValues: {},
  onInputChange: () => {},
  onApiPress: () => {},
};

/** Walks the tree and renders each node via the registry. */
export function NodeRenderer({
  node,
  editor,
  theme = 'light',
  root = false,
  runtime = EMPTY_RUNTIME,
}: NodeRendererProps): ReactElement | null {
  const element = renderNode(node, editor, theme, root, runtime);
  if (!editor) return element;
  return (
    <View id={editorDomId(node.id)} style={WRAPPER}>
      {element}
    </View>
  );
}

function apiValue(data: unknown, path: string): unknown {
  if (path === '' || path === '$') return data;
  const parts =
    path
      .replace(/^\$\.?/, '')
      .match(/(?:[^.[\]]+)|\[(?:\d+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\]/g) ?? [];
  return parts.reduce<unknown>((current, part) => {
    let key = part;
    if (part.startsWith('[')) {
      const segment = part.slice(1, -1);
      if (segment.startsWith('"')) {
        try {
          key = JSON.parse(segment) as string;
        } catch {
          key = segment.slice(1, -1);
        }
      } else if (segment.startsWith("'")) {
        key = segment.slice(1, -1).replace(/\\(['\\])/g, '$1');
      } else {
        key = segment;
      }
    }
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, data);
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function renderNode(
  node: Node,
  editor: EditorOptions | undefined,
  theme: AppTheme,
  root: boolean,
  runtime: RendererRuntime,
): ReactElement | null {
  if (node.visibilityCondition) {
    const { requestId, path } = node.visibilityCondition;
    if (!evaluateApiCondition(node.visibilityCondition, apiValue(runtime.apiData[requestId], path))) return null;
  }
  if (!getComponent(node.type)) {
    return <ErrorPlaceholder message={`Unknown component type "${node.type}"`} />;
  }
  const entry = getRenderer(node.type);
  if (!entry) {
    return <ErrorPlaceholder message={`No renderer for "${node.type}"`} />;
  }
  const children = node.children.map((child) => (
    <NodeRenderer key={child.id} node={child} editor={editor} theme={theme} runtime={runtime} />
  ));
  const props = { ...node.props };
  for (const [property, binding] of Object.entries(node.bindings ?? {})) {
    const boundValue = apiValue(runtime.apiData[binding.requestId], binding.path);
    if (boundValue === undefined) continue;
    props[property] =
      property === 'items' && Array.isArray(boundValue)
        ? boundValue.map(displayValue).join('\n')
        : displayValue(boundValue);
  }
  const themedStyle = { ...styleForTheme(node.style, theme) };
  if (root && theme === 'dark') themedStyle.backgroundColor ??= '#171717';
  if (node.type === 'Text' && theme === 'dark') themedStyle.color ??= '#fafaf9';
  if (node.type === 'Image' && !node.props.source && theme === 'dark') themedStyle.backgroundColor ??= '#292524';
  const style = editor?.selectedId === node.id ? { ...themedStyle, ...SELECTION_OUTLINE } : themedStyle;
  return entry.render(props, style, children, theme, node.id, runtime);
}
