import type { NodeStyle } from '@dhoop/schema';
import { jsString } from './jsx';

/** Object-literal lines for one style entry, in the tree's key order. */
export function printStyleEntry(key: string, style: NodeStyle): string[] {
  const transforms: string[] = [];
  const props = Object.entries(style).flatMap(([name, value]) => {
    if (value === undefined) return [];
    if (name === 'scale') {
      transforms.push(`{ scale: ${String(value)} }`);
      return [];
    }
    if (name === 'rotateDeg') {
      transforms.push(`{ rotate: ${jsString(`${String(value)}deg`)} }`);
      return [];
    }
    if (name === 'translateX' || name === 'translateY') {
      transforms.push(`{ ${name}: ${String(value)} }`);
      return [];
    }
    return [`    ${name}: ${typeof value === 'number' ? String(value) : jsString(value)},`];
  });
  if (transforms.length > 0) {
    props.push(`    transform: [${transforms.join(', ')}],`);
  }
  return [`  ${key}: {`, ...props, '  },'];
}

/** Combines the node's generated StyleSheet reference with an inline component style. */
export function mergeStyleAttrs(styleAttrs: string[], inlineStyle: string): string[] {
  const styleAttr = styleAttrs.find((value) => value.startsWith('style={'));
  const expression = styleAttr?.match(/^style=\{(.+)\}$/)?.[1];
  return [
    ...styleAttrs.filter((value) => value !== styleAttr),
    `style={[${inlineStyle}, ${expression ?? '{}'}]}`,
  ];
}
