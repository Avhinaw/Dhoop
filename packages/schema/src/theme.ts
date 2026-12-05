import type { NodeStyle } from './style';

export type AppTheme = 'light' | 'dark';

const darkColorMap = {
  backgroundColor: {
    '#ffffff': '#171717',
    '#fff': '#171717',
    '#f5f5f4': '#292524',
    '#f5f5f5': '#292524',
    '#e7e5e4': '#44403c',
    '#d6d3d1': '#57534e',
    '#fff7ed': '#292524',
  },
  borderColor: {
    '#e7e5e4': '#44403c',
    '#d6d3d1': '#57534e',
  },
  color: {
    '#111111': '#fafaf9',
    '#111': '#fafaf9',
    '#000000': '#fafaf9',
    '#000': '#fafaf9',
    '#555555': '#d6d3d1',
    '#57534e': '#d6d3d1',
    '#78716c': '#a8a29e',
    '#431407': '#fed7aa',
  },
};

/** Recolors the editor's standard light palette while leaving custom colors intact. */
export function styleForTheme(style: NodeStyle, theme: AppTheme): NodeStyle {
  if (theme === 'light') return style;
  const themed = { ...style };
  for (const key of ['backgroundColor', 'borderColor', 'color'] as const) {
    const color = style[key];
    if (color) {
      const palette = darkColorMap[key] as Readonly<Record<string, string>>;
      themed[key] = palette[color.toLowerCase()] ?? color;
    }
  }
  return themed;
}
