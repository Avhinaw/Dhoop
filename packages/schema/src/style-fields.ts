import type { NodeStyle } from './style';
import { styleSchema } from './style';

export type StyleGroup = 'Layout' | 'Position' | 'Spacing' | 'Appearance' | 'Text';

/** One editable style key in the property panel. `size` accepts a number or "50%". */
export type StyleField = { key: keyof NodeStyle; label: string; group: StyleGroup } & (
  | { kind: 'number' | 'size' | 'color' | 'font' }
  | { kind: 'select'; options: readonly string[] }
);

const s = styleSchema.shape;

const number = (key: keyof NodeStyle, label: string, group: StyleGroup): StyleField => ({ key, label, group, kind: 'number' });
const size = (key: keyof NodeStyle, label: string, group: StyleGroup): StyleField => ({ key, label, group, kind: 'size' });
const color = (key: keyof NodeStyle, label: string, group: StyleGroup): StyleField => ({ key, label, group, kind: 'color' });
const font = (key: keyof NodeStyle, label: string, group: StyleGroup): StyleField => ({ key, label, group, kind: 'font' });
const select = (key: keyof NodeStyle, label: string, group: StyleGroup, options: readonly string[]): StyleField => ({
  key,
  label,
  group,
  kind: 'select',
  options,
});

/** Every key in `styleSchema` has exactly one entry here (enforced by a test). */
export const styleFields: readonly StyleField[] = [
  number('flex', 'Flex', 'Layout'),
  select('flexDirection', 'Direction', 'Layout', s.flexDirection.unwrap().options),
  select('flexWrap', 'Wrap', 'Layout', s.flexWrap.unwrap().options),
  number('flexGrow', 'Flex grow', 'Layout'),
  number('flexShrink', 'Flex shrink', 'Layout'),
  select('justifyContent', 'Justify content', 'Layout', s.justifyContent.unwrap().options),
  select('alignItems', 'Align items', 'Layout', s.alignItems.unwrap().options),
  select('alignSelf', 'Align self', 'Layout', s.alignSelf.unwrap().options),
  number('gap', 'Gap', 'Layout'),
  size('width', 'Width', 'Layout'),
  size('minWidth', 'Min width', 'Layout'),
  size('maxWidth', 'Max width', 'Layout'),
  size('height', 'Height', 'Layout'),
  size('minHeight', 'Min height', 'Layout'),
  size('maxHeight', 'Max height', 'Layout'),
  number('aspectRatio', 'Aspect ratio', 'Layout'),

  select('position', 'Position', 'Position', s.position.unwrap().options),
  number('top', 'Top', 'Position'),
  number('right', 'Right', 'Position'),
  number('bottom', 'Bottom', 'Position'),
  number('left', 'Left', 'Position'),
  number('zIndex', 'Z-index', 'Position'),

  number('padding', 'Padding', 'Spacing'),
  number('paddingHorizontal', 'Padding horizontal', 'Spacing'),
  number('paddingVertical', 'Padding vertical', 'Spacing'),
  number('paddingTop', 'Padding top', 'Spacing'),
  number('paddingRight', 'Padding right', 'Spacing'),
  number('paddingBottom', 'Padding bottom', 'Spacing'),
  number('paddingLeft', 'Padding left', 'Spacing'),
  number('margin', 'Margin', 'Spacing'),
  number('marginHorizontal', 'Margin horizontal', 'Spacing'),
  number('marginVertical', 'Margin vertical', 'Spacing'),
  number('marginTop', 'Margin top', 'Spacing'),
  number('marginRight', 'Margin right', 'Spacing'),
  number('marginBottom', 'Margin bottom', 'Spacing'),
  number('marginLeft', 'Margin left', 'Spacing'),

  color('backgroundColor', 'Background', 'Appearance'),
  color('backgroundGradientStart', 'Gradient start', 'Appearance'),
  color('backgroundGradientEnd', 'Gradient end', 'Appearance'),
  select('backgroundGradientDirection', 'Gradient direction', 'Appearance', s.backgroundGradientDirection.unwrap().options),
  number('opacity', 'Opacity', 'Appearance'),
  select('overflow', 'Overflow', 'Appearance', s.overflow.unwrap().options),
  color('shadowColor', 'Shadow color', 'Appearance'),
  number('shadowOpacity', 'Shadow opacity', 'Appearance'),
  number('shadowRadius', 'Shadow radius', 'Appearance'),
  number('elevation', 'Elevation', 'Appearance'),
  number('scale', 'Scale', 'Position'),
  number('rotateDeg', 'Rotate (deg)', 'Position'),
  number('translateX', 'Translate X', 'Position'),
  number('translateY', 'Translate Y', 'Position'),
  number('borderRadius', 'Border radius', 'Appearance'),
  number('borderTopLeftRadius', 'Top-left radius', 'Appearance'),
  number('borderTopRightRadius', 'Top-right radius', 'Appearance'),
  number('borderBottomRightRadius', 'Bottom-right radius', 'Appearance'),
  number('borderBottomLeftRadius', 'Bottom-left radius', 'Appearance'),
  number('borderWidth', 'Border width', 'Appearance'),
  number('borderTopWidth', 'Top border width', 'Appearance'),
  number('borderRightWidth', 'Right border width', 'Appearance'),
  number('borderBottomWidth', 'Bottom border width', 'Appearance'),
  number('borderLeftWidth', 'Left border width', 'Appearance'),
  color('borderColor', 'Border color', 'Appearance'),

  color('color', 'Text color', 'Text'),
  font('fontFamily', 'Font family', 'Text'),
  number('fontSize', 'Font size', 'Text'),
  select('fontWeight', 'Font weight', 'Text', s.fontWeight.unwrap().options),
  select('fontStyle', 'Font style', 'Text', s.fontStyle.unwrap().options),
  select('textAlign', 'Text align', 'Text', s.textAlign.unwrap().options),
  number('lineHeight', 'Line height', 'Text'),
  number('letterSpacing', 'Letter spacing', 'Text'),
  select('textDecorationLine', 'Decoration', 'Text', s.textDecorationLine.unwrap().options),
  select('textTransform', 'Transform', 'Text', s.textTransform.unwrap().options),
];

export const styleGroups: readonly StyleGroup[] = ['Layout', 'Position', 'Spacing', 'Appearance', 'Text'];
