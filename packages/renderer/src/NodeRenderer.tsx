import type { ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';
import {
  constrainPercentageWidth,
  evaluateApiCondition,
  getComponent,
  styleForTheme,
  type AppTheme,
  type Node,
  type NodeStyle,
} from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import { getRenderer } from './registry';
import { editorDomId, SELECTION_OUTLINE, type EditorOptions, type RenderStyle } from './selection';
import type { RendererRuntime } from './define';

// `contents` removes the wrapper's own box, so it can't change the node's layout.
const WRAPPER: ViewStyle = { display: 'contents' };

interface NodeRendererProps {
  node: Node;
  theme?: AppTheme;
  root?: boolean;
  parentFlexDirection?: NodeStyle['flexDirection'];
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
  parentFlexDirection,
  runtime = EMPTY_RUNTIME,
}: NodeRendererProps): ReactElement | null {
  const element = renderNode(node, editor, theme, root, runtime, parentFlexDirection);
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
  parentFlexDirection?: NodeStyle['flexDirection'],
): ReactElement | null {
  if (node.visibilityCondition) {
    const { requestId, path } = node.visibilityCondition;
    if (!evaluateApiCondition(node.visibilityCondition, apiValue(runtime.apiData[requestId], path))) return null;
  }
  const component = getComponent(node.type);
  if (!component) {
    return <ErrorPlaceholder message={`Unknown component type "${node.type}"`} />;
  }
  const entry = getRenderer(node.type);
  if (!entry) {
    return <ErrorPlaceholder message={`No renderer for "${node.type}"`} />;
  }
  const childFlexDirection = node.style.flexDirection ?? component.defaultStyle.flexDirection ?? 'column';
  const children = node.children.map((child) => (
    <NodeRenderer
      key={child.id}
      node={child}
      editor={editor}
      theme={theme}
      runtime={runtime}
      parentFlexDirection={childFlexDirection}
    />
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
  const {
    backgroundGradientStart,
    backgroundGradientEnd,
    backgroundGradientDirection,
    ...restStyle
  } = constrainPercentageWidth(styleForTheme(node.style, theme), parentFlexDirection);
  const themedStyle: Record<string, unknown> = { ...restStyle };
  if (backgroundGradientStart && backgroundGradientEnd) {
    const angle =
      backgroundGradientDirection === 'vertical'
        ? '180deg'
        : backgroundGradientDirection === 'horizontal'
          ? '90deg'
          : backgroundGradientDirection === 'diagonalReverse'
            ? '225deg'
            : '135deg';
    themedStyle.backgroundImage = `linear-gradient(${angle}, ${backgroundGradientStart}, ${backgroundGradientEnd})`;
  }
  if (root && theme === 'dark') themedStyle.backgroundColor ??= '#171717';
  if (node.type === 'Text' && theme === 'dark') themedStyle.color ??= '#fafaf9';
  if (node.type === 'Image' && !node.props.source && theme === 'dark') themedStyle.backgroundColor ??= '#292524';
  const style = (editor?.selectedId === node.id ? { ...themedStyle, ...SELECTION_OUTLINE } : themedStyle) as RenderStyle;
  return entry.render(props, style, children, theme, node.id, runtime);
}
