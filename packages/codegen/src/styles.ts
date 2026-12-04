import type { NodeStyle } from '@dhoop/schema';
import { jsString } from './jsx';

/** Object-literal lines for one style entry, in the tree's key order. */
export function printStyleEntry(key: string, style: NodeStyle): string[] {
  const props = Object.entries(style).flatMap(([name, value]) =>
    value === undefined
      ? []
      : [`    ${name}: ${typeof value === 'number' ? String(value) : jsString(value)},`],
  );
  return [`  ${key}: {`, ...props, '  },'];
}
