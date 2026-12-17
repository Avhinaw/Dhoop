import { z } from 'zod';

// Hex (#rgb, #rrggbb, #rrggbbaa), rgb()/rgba(), or "transparent".
// Named colors are deliberately excluded so every platform renders them the same.
const COLOR_RE =
  /^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)|transparent)$/;

const color = z.string().regex(COLOR_RE, 'Invalid color');

// Typed as `${number}%` so the value is assignable to React Native's width/height.
const PERCENT_RE = /^\d+(\.\d+)?%$/;
const percent = z.custom<`${number}%`>(
  (v) => typeof v === 'string' && PERCENT_RE.test(v),
  'Expected a percentage like "50%"',
);
const size = z.union([z.number().nonnegative(), percent]);
const space = z.number().nonnegative();

/**
 * Safe subset of React Native styles. Strict: unknown keys are rejected so the
 * tree can never carry styles the renderer/codegen don't understand.
 */
export const styleSchema = z
  .object({
    // Layout
    flex: z.number(),
    flexDirection: z.enum(['row', 'column', 'row-reverse', 'column-reverse']),
    flexWrap: z.enum(['nowrap', 'wrap', 'wrap-reverse']),
    flexGrow: z.number().nonnegative(),
    flexShrink: z.number().nonnegative(),
    justifyContent: z.enum([
      'flex-start',
      'center',
      'flex-end',
      'space-between',
      'space-around',
      'space-evenly',
    ]),
    alignItems: z.enum(['flex-start', 'center', 'flex-end', 'stretch', 'baseline']),
    alignSelf: z.enum(['auto', 'flex-start', 'center', 'flex-end', 'stretch', 'baseline']),
    gap: space,
    width: size,
    minWidth: size,
    maxWidth: size,
    height: size,
    minHeight: size,
    maxHeight: size,
    aspectRatio: z.number().positive(),

    // Free-form positioning (absolute children are placed relative to their parent)
    position: z.enum(['relative', 'absolute']),
    top: z.number(),
    right: z.number(),
    bottom: z.number(),
    left: z.number(),
    zIndex: z.number().int(),

    // Spacing
    padding: space,
    paddingHorizontal: space,
    paddingVertical: space,
    paddingTop: space,
    paddingRight: space,
    paddingBottom: space,
    paddingLeft: space,
    margin: z.number(),
    marginHorizontal: z.number(),
    marginVertical: z.number(),
    marginTop: z.number(),
    marginRight: z.number(),
    marginBottom: z.number(),
    marginLeft: z.number(),

    // Appearance
    backgroundColor: color,
    backgroundGradientStart: color,
    backgroundGradientEnd: color,
    backgroundGradientDirection: z.enum(['vertical', 'horizontal', 'diagonal', 'diagonalReverse']),
    opacity: z.number().min(0).max(1),
    overflow: z.enum(['visible', 'hidden', 'scroll']),
    shadowColor: color,
    shadowOpacity: z.number().min(0).max(1),
    shadowRadius: space,
    elevation: space,
    scale: z.number().min(0).max(10),
    rotateDeg: z.number().min(-360).max(360),
    translateX: z.number(),
    translateY: z.number(),
    borderRadius: space,
    borderTopLeftRadius: space,
    borderTopRightRadius: space,
    borderBottomRightRadius: space,
    borderBottomLeftRadius: space,
    borderWidth: space,
    borderTopWidth: space,
    borderRightWidth: space,
    borderBottomWidth: space,
    borderLeftWidth: space,
    borderColor: color,

    // Text
    color,
    fontFamily: z.string().trim().min(1),
    fontSize: z.number().positive(),
    fontWeight: z.enum(['normal', 'bold', '100', '200', '300', '400', '500', '600', '700', '800', '900']),
    fontStyle: z.enum(['normal', 'italic']),
    textAlign: z.enum(['auto', 'left', 'right', 'center', 'justify']),
    lineHeight: z.number().positive(),
    letterSpacing: z.number(),
    textDecorationLine: z.enum(['none', 'underline', 'line-through', 'underline line-through']),
    textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']),
  })
  .partial()
  .strict();

export type NodeStyle = z.infer<typeof styleSchema>;

/** Keeps fluid widths inside their parent; fixed pixel widths remain free to overflow. */
export function constrainPercentageWidth(
  style: NodeStyle,
  parentFlexDirection?: NodeStyle['flexDirection'],
): NodeStyle {
  const widthPercent = typeof style.width === 'string' ? Number.parseFloat(style.width) : null;
  const maxWidthPercent = typeof style.maxWidth === 'string' ? Number.parseFloat(style.maxWidth) : null;
  const isFluidWidth =
    widthPercent !== null &&
    widthPercent <= 100 &&
    (style.maxWidth === undefined || (maxWidthPercent !== null && maxWidthPercent > 100));
  const isHorizontalParent = parentFlexDirection === 'row' || parentFlexDirection === 'row-reverse';
  if (!isFluidWidth && (!isHorizontalParent || widthPercent === null || widthPercent > 100)) return style;

  const constrainedStyle = { ...style };
  if (isFluidWidth) constrainedStyle.maxWidth = '100%';
  if (isHorizontalParent && widthPercent !== null && widthPercent <= 100) {
    constrainedStyle.flexShrink ??= 1;
  }
  return constrainedStyle;
}
