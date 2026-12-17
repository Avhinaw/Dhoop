import {
  AvatarComponent,
  BadgeComponent,
  CardComponent,
  DividerComponent,
  IconComponent,
  LinearGradientComponent,
  ProgressBarComponent,
} from '@dhoop/schema';
import { attr, jsString } from '../jsx';
import { defineCodegen } from '../define';

const GRADIENT_COORDS = {
  vertical: { start: '{ x: 0, y: 0 }', end: '{ x: 0, y: 1 }' },
  horizontal: { start: '{ x: 0, y: 0 }', end: '{ x: 1, y: 0 }' },
  diagonal: { start: '{ x: 0, y: 0 }', end: '{ x: 1, y: 1 }' },
  diagonalReverse: { start: '{ x: 1, y: 0 }', end: '{ x: 0, y: 1 }' },
} as const;

export const linearGradientCodegen = defineCodegen(
  LinearGradientComponent,
  [],
  ({ props, styleAttrs, children }) => {
    const coords = GRADIENT_COORDS[props.direction] ?? GRADIENT_COORDS.diagonal;
    return {
      tag: 'LinearGradient',
      attrs: [
        `colors={[${jsString(props.startColor)}, ${jsString(props.endColor)}]}`,
        `start={${coords.start}}`,
        `end={${coords.end}}`,
        ...styleAttrs,
      ],
      children,
    };
  },
);

export const cardCodegen = defineCodegen(CardComponent, ['View'], ({ props, styleAttrs, children }) => {
  const shadow = props.elevated
    ? '{ shadowColor: "#0f172a", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 }'
    : null;
  const attrs = shadow
    ? [styleAttrs[0] ? `style={[${shadow}, ${styleAttrs[0].slice('style={'.length, -1)}]}` : `style={${shadow}}`]
    : styleAttrs;
  return {
    tag: 'View',
    attrs,
    children,
  };
});

const BADGE_VARIANTS = {
  primary: { bg: '#ede9fe', fg: '#5b21b6' },
  success: { bg: '#dcfce7', fg: '#166534' },
  warning: { bg: '#fef3c7', fg: '#92400e' },
  danger: { bg: '#fee2e2', fg: '#991b1b' },
  neutral: { bg: '#f1f5f9', fg: '#334155' },
} as const;

export const badgeCodegen = defineCodegen(BadgeComponent, ['View', 'Text'], ({ props, styleAttrs }) => {
  const palette = BADGE_VARIANTS[props.variant] ?? BADGE_VARIANTS.primary;
  const baseStyle = `{ backgroundColor: ${jsString(palette.bg)} }`;
  const styleAttr = styleAttrs[0]
    ? `style={[${baseStyle}, ${styleAttrs[0].slice('style={'.length, -1)}]}`
    : `style={${baseStyle}}`;
  return {
    tag: 'View',
    attrs: [styleAttr],
    children: [
      {
        tag: 'Text',
        attrs: [`style={{ color: ${jsString(palette.fg)}, fontSize: 12, fontWeight: "600" }}`],
        children: [props.text],
      },
    ],
  };
});

export const avatarCodegen = defineCodegen(AvatarComponent, ['View', 'Image', 'Text'], ({ props, styleAttrs }) => {
  const size = props.size;
  const bg = props.backgroundColor ?? '#6d4aff';
  const baseStyle = `{ width: ${size}, height: ${size}, borderRadius: ${size / 2}, backgroundColor: ${jsString(bg)}, alignItems: "center", justifyContent: "center", overflow: "hidden" }`;
  const styleAttr = styleAttrs[0]
    ? `style={[${baseStyle}, ${styleAttrs[0].slice('style={'.length, -1)}]}`
    : `style={${baseStyle}}`;
  const source = props.source?.trim();
  return {
    tag: 'View',
    attrs: [styleAttr],
    children: [
      source
        ? {
            tag: 'Image',
            attrs: [`source={{ uri: ${jsString(source)} }}`, `style={{ width: ${size}, height: ${size} }}`],
            children: [],
          }
        : {
            tag: 'Text',
            attrs: [`style={{ color: "#ffffff", fontWeight: "700", fontSize: ${Math.max(11, Math.round(size * 0.36))} }}`],
            children: [props.initials || '?'],
          },
    ],
  };
});

export const dividerCodegen = defineCodegen(DividerComponent, ['View'], ({ props, styleAttrs }) => {
  const baseStyle = `{ height: ${props.thickness}, backgroundColor: ${jsString(props.color)}, width: "100%" }`;
  const styleAttr = styleAttrs[0]
    ? `style={[${baseStyle}, ${styleAttrs[0].slice('style={'.length, -1)}]}`
    : `style={${baseStyle}}`;
  return {
    tag: 'View',
    attrs: [styleAttr],
    children: [],
  };
});

export const progressBarCodegen = defineCodegen(ProgressBarComponent, ['View'], ({ props, styleAttrs }) => {
  const pct = Math.max(0, Math.min(100, props.progress));
  const baseStyle = `{ height: ${props.height}, backgroundColor: ${jsString(props.trackColor)}, borderRadius: ${props.height / 2}, overflow: "hidden" }`;
  const styleAttr = styleAttrs[0]
    ? `style={[${baseStyle}, ${styleAttrs[0].slice('style={'.length, -1)}]}`
    : `style={${baseStyle}}`;
  return {
    tag: 'View',
    attrs: [styleAttr],
    children: [
      {
        tag: 'View',
        attrs: [`style={{ width: "${pct}%", height: "100%", backgroundColor: ${jsString(props.color)}, borderRadius: ${props.height / 2} }}`],
        children: [],
      },
    ],
  };
});

const IONICON_MAP: Record<string, string> = {
  sparkles: 'sparkles',
  home: 'home',
  search: 'search',
  heart: 'heart',
  star: 'star',
  cart: 'cart',
  user: 'person',
  bell: 'notifications',
  settings: 'settings',
  check: 'checkmark',
  plus: 'add',
  'arrow-right': 'arrow-forward',
  comment: 'chatbubble-outline',
  bookmark: 'bookmark-outline',
  share: 'share-outline',
  camera: 'camera-outline',
  play: 'play',
  pause: 'pause',
  'more-horizontal': 'ellipsis-horizontal',
  'chevron-left': 'chevron-back',
  close: 'close',
  lock: 'lock-closed-outline',
  edit: 'create-outline',
  trash: 'trash-outline',
};

export const iconCodegen = defineCodegen(IconComponent, [], ({ props, styleAttrs }) => ({
  tag: 'Ionicons',
  attrs: [
    ...attr('name', IONICON_MAP[props.name] ?? 'sparkles'),
    `size={${props.size}}`,
    ...attr('color', props.color),
    ...styleAttrs,
  ],
  children: [],
}));
