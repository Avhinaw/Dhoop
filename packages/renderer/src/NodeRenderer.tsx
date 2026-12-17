import { useEffect, useState, type ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';
import {
  constrainPercentageWidth,
  evaluateApiCondition,
  getComponent,
  styleForTheme,
  type AppTheme,
  type DesignTokens,
  type Node,
  type NodeAnimation,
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
  designTokens?: DesignTokens;
  viewport?: 'mobile' | 'tablet';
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
  designTokens,
  viewport = 'mobile',
  root = false,
  parentFlexDirection,
  runtime = EMPTY_RUNTIME,
}: NodeRendererProps): ReactElement | null {
  const element = renderNode(node, editor, theme, designTokens, viewport, root, runtime, parentFlexDirection);
  const animated =
    !editor && node.animation && node.animation.preset !== 'none' ? (
      <AnimatedNode animation={node.animation}>{element}</AnimatedNode>
    ) : (
      element
    );
  if (!editor) return animated;
  return (
    <View id={editorDomId(node.id)} style={WRAPPER}>
      {animated}
    </View>
  );
}

const EASING_CSS: Record<NodeAnimation['easing'], string> = {
  linear: 'linear',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
};

function AnimatedNode({ animation, children }: { animation: NodeAnimation; children: ReactElement | null }) {
  const [active, setActive] = useState(animation.trigger !== 'onLoad' && animation.trigger !== 'onVisible');
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    if (animation.trigger === 'onLoad' || animation.trigger === 'onVisible') {
      const id = requestAnimationFrame(() => setActive(true));
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [animation.trigger, animation.preset]);

  const timing = animation.preset === 'spring' ? 'cubic-bezier(0.34, 1.56, 0.64, 1)' : EASING_CSS[animation.easing];
  const transition = `transform ${animation.duration}ms ${timing} ${animation.delay}ms, opacity ${animation.duration}ms ${timing} ${animation.delay}ms`;
  const initialTransform =
    animation.preset === 'slide'
      ? 'translateY(16px)'
      : animation.preset === 'scale' || animation.preset === 'spring'
        ? 'scale(0.92)'
        : animation.preset === 'rotate'
          ? 'rotate(-6deg)'
          : 'none';

  const handlePress = () => {
    if (animation.trigger !== 'onPress') return;
    setPulsing(true);
    setTimeout(() => setPulsing(false), Math.max(120, animation.duration));
  };

  const transformValue = pulsing
    ? animation.preset === 'spring' || animation.preset === 'scale'
      ? 'scale(1.22)'
      : initialTransform
    : active
      ? 'none'
      : initialTransform;

  return (
    <div
      onClick={animation.trigger === 'onPress' ? handlePress : undefined}
      style={{
        opacity: animation.preset === 'fade' && !active ? 0 : 1,
        transform: transformValue,
        transition,
      }}
    >
      {children}
    </div>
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

function interpolateItemNode(node: Node, item: unknown, index: number): Node {
  const replaceTokens = (raw: string): string =>
    raw.replace(/\{\{item(?:\.([^}]+))?\}\}/g, (_match, path?: string) => {
      if (!path) return displayValue(item);
      return displayValue(apiValue(item, path.trim()));
    });

  const nextProps: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node.props)) {
    nextProps[k] = typeof v === 'string' ? replaceTokens(v) : v;
  }
  return {
    ...node,
    id: `${node.id}__item_${index}`,
    props: nextProps,
    children: node.children.map((child) => interpolateItemNode(child, item, index)),
  };
}

function renderNode(
  node: Node,
  editor: EditorOptions | undefined,
  theme: AppTheme,
  designTokens: DesignTokens | undefined,
  viewport: 'mobile' | 'tablet',
  root: boolean,
  runtime: RendererRuntime,
  parentFlexDirection?: NodeStyle['flexDirection'],
): ReactElement | null {
  if (!editor) {
    const override = runtime.inputValues[`__visible:${node.id}`];
    if (override === 'false') return null;
    if ((node.type === 'Modal' || node.type === 'BottomSheet') && override !== 'true' && node.props.visible === false) return null;
  }
  if (node.visibilityCondition) {
    const cond = node.visibilityCondition;
    const actual = cond.inputNodeId
      ? runtime.inputValues[cond.inputNodeId]
      : cond.variableId
        ? runtime.variables?.[cond.variableId]
        : cond.requestId
          ? apiValue(runtime.apiData[cond.requestId], cond.path ?? '$')
          : undefined;
    if (!evaluateApiCondition(node.visibilityCondition, actual)) return null;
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
  let effectiveChildrenNodes = node.children;
  if (!editor && node.type === 'Repeater' && typeof node.props.requestId === 'string' && node.props.requestId) {
    const rawList = apiValue(runtime.apiData[node.props.requestId], typeof node.props.path === 'string' ? node.props.path : '$');
    if (Array.isArray(rawList)) {
      effectiveChildrenNodes = rawList.flatMap((item, index) =>
        node.children.map((child) => interpolateItemNode(child, item, index)),
      );
    }
  }
  const children = effectiveChildrenNodes.map((child) => (
    <NodeRenderer
      key={child.id}
      node={child}
      editor={editor}
      theme={theme}
      designTokens={designTokens}
      viewport={viewport}
      runtime={runtime}
      parentFlexDirection={childFlexDirection}
    />
  ));
  const props = { ...node.props };
  if (!editor && node.type === 'Text' && typeof props.text === 'string' && props.text.includes('{{var:')) {
    props.text = props.text.replace(/\{\{var:([^}]+)\}\}/g, (_match, rawId: string) => {
      const varId = rawId.trim();
      const val = runtime.variables?.[varId] ?? runtime.inputValues[varId];
      return val === undefined ? '' : displayValue(val);
    });
  }
  for (const [property, binding] of Object.entries(node.bindings ?? {})) {
    const boundValue = apiValue(runtime.apiData[binding.requestId], binding.path);
    if (boundValue === undefined) continue;
    props[property] =
      property === 'items' && Array.isArray(boundValue)
        ? boundValue.map(displayValue).join('\n')
        : displayValue(boundValue);
  }
  const mergedStyle: NodeStyle = {
    ...node.style,
    ...(node.responsiveStyles?.web ?? {}),
    ...(viewport === 'tablet' ? (node.responsiveStyles?.tablet ?? {}) : {}),
  };
  const {
    backgroundGradientStart,
    backgroundGradientEnd,
    backgroundGradientDirection,
    scale,
    rotateDeg,
    translateX,
    translateY,
    ...restStyle
  } = constrainPercentageWidth(styleForTheme(mergedStyle, theme), parentFlexDirection);
  const themedStyle: Record<string, unknown> = { ...restStyle };
  const transforms: Array<Record<string, unknown>> = [];
  if (scale !== undefined) transforms.push({ scale });
  if (rotateDeg !== undefined) transforms.push({ rotate: `${rotateDeg}deg` });
  if (translateX !== undefined) transforms.push({ translateX });
  if (translateY !== undefined) transforms.push({ translateY });
  if (transforms.length > 0) themedStyle.transform = transforms;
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
  if (root) {
    if (designTokens?.colors?.background) themedStyle.backgroundColor ??= designTokens.colors.background;
    if (theme === 'dark') themedStyle.backgroundColor ??= '#171717';
  }
  if (node.type === 'Text') {
    if (designTokens?.colors?.text) themedStyle.color ??= designTokens.colors.text;
    if (theme === 'dark') themedStyle.color ??= '#fafaf9';
  }
  if (node.type === 'Image' && !node.props.source && theme === 'dark') themedStyle.backgroundColor ??= '#292524';
  const style = (editor?.selectedId === node.id ? { ...themedStyle, ...SELECTION_OUTLINE } : themedStyle) as RenderStyle;
  return entry.render(props, style, children, theme, node.id, runtime);
}
