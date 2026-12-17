import { Image as RNImage, Pressable as RNPressable, ScrollView as RNScrollView, Text as RNText, View as RNView } from 'react-native';
import {
  AvatarComponent,
  BadgeComponent,
  BottomSheetComponent,
  CardComponent,
  CarouselComponent,
  CheckboxComponent,
  DividerComponent,
  IconComponent,
  LinearGradientComponent,
  ProgressBarComponent,
  RepeaterComponent,
  SelectComponent,
  TabsComponent,
} from '@dhoop/schema';
import { defineRenderer } from '../define';

const GRADIENT_ANGLES = {
  vertical: '180deg',
  horizontal: '90deg',
  diagonal: '135deg',
  diagonalReverse: '225deg',
} as const;

export const linearGradientRenderer = defineRenderer(LinearGradientComponent, ({ props, style, children }) => {
  const angle = GRADIENT_ANGLES[props.direction] ?? '135deg';
  const gradientStyle = {
    backgroundImage: `linear-gradient(${angle}, ${props.startColor}, ${props.endColor})`,
  } as Record<string, unknown>;
  return <RNView style={[gradientStyle as never, style]}>{children}</RNView>;
});

export const cardRenderer = defineRenderer(CardComponent, ({ props, style, children }) => (
  <RNView
    style={[
      props.elevated
        ? {
            shadowColor: '#0f172a',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.08,
            shadowRadius: 12,
            elevation: 3,
          }
        : undefined,
      style,
    ]}
  >
    {children}
  </RNView>
));

const BADGE_VARIANTS = {
  primary: { bg: '#ede9fe', fg: '#5b21b6' },
  success: { bg: '#dcfce7', fg: '#166534' },
  warning: { bg: '#fef3c7', fg: '#92400e' },
  danger: { bg: '#fee2e2', fg: '#991b1b' },
  neutral: { bg: '#f1f5f9', fg: '#334155' },
} as const;

export const badgeRenderer = defineRenderer(BadgeComponent, ({ props, style }) => {
  const palette = BADGE_VARIANTS[props.variant] ?? BADGE_VARIANTS.primary;
  return (
    <RNView style={[{ backgroundColor: palette.bg }, style]}>
      <RNText style={{ color: palette.fg, fontSize: 12, fontWeight: '600' }}>{props.text}</RNText>
    </RNView>
  );
});

export const avatarRenderer = defineRenderer(AvatarComponent, ({ props, style }) => {
  const size = props.size;
  const source = props.source?.trim();
  return (
    <RNView
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: props.backgroundColor ?? '#6d4aff',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {source ? (
        <RNImage source={{ uri: source }} style={{ width: size, height: size }} />
      ) : (
        <RNText style={{ color: '#ffffff', fontWeight: '700', fontSize: Math.max(11, Math.round(size * 0.36)) }}>
          {props.initials || '?'}
        </RNText>
      )}
    </RNView>
  );
});

export const dividerRenderer = defineRenderer(DividerComponent, ({ props, style }) => (
  <RNView style={[{ height: props.thickness, backgroundColor: props.color, width: '100%' }, style]} />
));

export const progressBarRenderer = defineRenderer(ProgressBarComponent, ({ props, style }) => {
  const pct = Math.max(0, Math.min(100, props.progress));
  return (
    <RNView
      style={[
        {
          height: props.height,
          backgroundColor: props.trackColor,
          borderRadius: props.height / 2,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <RNView
        style={{
          width: `${pct}%`,
          height: '100%',
          backgroundColor: props.color,
          borderRadius: props.height / 2,
        }}
      />
    </RNView>
  );
});

const ICON_PATHS: Record<string, string> = {
  sparkles: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z',
  home: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z',
  search: 'M11 4a7 7 0 1 0 4.9 12l4.1 4.1 1.4-1.4-4.1-4.1A7 7 0 0 0 11 4zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  heart: 'M12 20.5l-1.4-1.3C5.4 14.5 2 11.4 2 7.5 2 4.4 4.4 2 7.5 2c1.8 0 3.5.9 4.5 2.2C13 2.9 14.7 2 16.5 2 19.6 2 22 4.4 22 7.5c0 3.9-3.4 7-8.6 11.7L12 20.5z',
  star: 'M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z',
  cart: 'M6 6h15l-1.5 8.5H8L6 6zm0 0L5 3H2m7 16a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm9 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9zm-4.3 13a2 2 0 0 1-3.4 0',
  settings: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm7.4-2.5a7.5 7.5 0 0 0 0-2l2-1.5-2-3.5-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-6L8.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.5 2 1.5a7.5 7.5 0 0 0 0 2l-2 1.5 2 3.5 2.4-1a7.6 7.6 0 0 0 1.7 1L9 20.5h6l.3-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.5-2-1.5z',
  check: 'M5 13l4 4L19 7',
  plus: 'M12 5v14M5 12h14',
  'arrow-right': 'M5 12h14m-6-6l6 6-6 6',
  comment: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  play: 'M6 4l14 8-14 8V4z',
  pause: 'M6 4h4v16H6V4zm8 0h4v16h-4V4z',
  'more-horizontal': 'M5 12h.01M12 12h.01M19 12h.01',
  'chevron-left': 'M15 18l-6-6 6-6',
  close: 'M18 6L6 18M6 6l12 12',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zm3 0V7a4 4 0 1 1 8 0v4',
  edit: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z',
  trash: 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
};

const STROKE_ONLY_ICONS = new Set([
  'check',
  'plus',
  'arrow-right',
  'bell',
  'cart',
  'comment',
  'bookmark',
  'share',
  'camera',
  'more-horizontal',
  'chevron-left',
  'close',
  'lock',
  'edit',
  'trash',
]);

export const iconRenderer = defineRenderer(IconComponent, ({ props, style, nodeId, runtime }) => {
  const path = ICON_PATHS[props.name] ?? ICON_PATHS.sparkles;
  const strokeOnly = STROKE_ONLY_ICONS.has(props.name);
  const isActive = Boolean(
    props.activeVariableId &&
      (runtime.variables?.[props.activeVariableId] === true ||
        runtime.variables?.[props.activeVariableId] === 'true' ||
        runtime.inputValues[props.activeVariableId] === 'true'),
  );
  const resolvedColor = isActive ? (props.activeColor ?? '#ef4444') : props.color;
  const iconBox = (
    <RNView style={[{ width: props.size, height: props.size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <svg width={props.size} height={props.size} viewBox="0 0 24 24" aria-hidden style={{ transition: 'transform 180ms ease' }}>
        <path
          d={path}
          fill={strokeOnly ? 'none' : resolvedColor}
          stroke={strokeOnly ? resolvedColor : 'none'}
          strokeWidth={strokeOnly ? 2 : 0}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transition: 'fill 180ms ease, stroke 180ms ease' }}
        />
      </svg>
    </RNView>
  );
  if (runtime.onNodePress) {
    return (
      <RNPressable
        onPress={() => runtime.onNodePress?.(nodeId)}
        style={({ pressed }) => ({
          opacity: pressed ? 0.6 : 1,
          transform: pressed ? [{ scale: 0.88 }] : undefined,
        })}
      >
        {iconBox}
      </RNPressable>
    );
  }
  return iconBox;
});

export const repeaterRenderer = defineRenderer(RepeaterComponent, ({ props, style, children }) => {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <RNView style={style}>
      {hasChildren ? (
        children
      ) : (
        <RNText style={{ color: '#64748b', fontSize: 13 }}>{props.emptyText || 'No items yet'}</RNText>
      )}
    </RNView>
  );
});

export const tabsRenderer = defineRenderer(TabsComponent, ({ props, style, theme, nodeId, runtime }) => {
  const items = props.tabs
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const stored = runtime.inputValues[nodeId];
  const activeIdx = stored !== undefined ? Number(stored) : props.activeIndex;
  const borderColor = theme === 'dark' ? '#2e3148' : '#e2e8f0';
  const inactiveText = theme === 'dark' ? '#a1a1aa' : '#64748b';
  return (
    <RNView style={[{ flexDirection: 'row', borderBottomWidth: 1, borderColor }, style]}>
      {items.map((label, index) => {
        const active = index === activeIdx;
        return (
          <RNPressable
            key={`${label}-${index}`}
            onPress={() => runtime.onInputChange(nodeId, String(index))}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: 'center',
              borderBottomWidth: active ? 2 : 0,
              borderColor: active ? props.accentColor : 'transparent',
            }}
          >
            <RNText style={{ fontSize: 13, fontWeight: active ? '700' : '500', color: active ? props.accentColor : inactiveText }}>
              {label}
            </RNText>
          </RNPressable>
        );
      })}
    </RNView>
  );
});

export const bottomSheetRenderer = defineRenderer(BottomSheetComponent, ({ props, style, children, theme }) => (
  <RNView
    style={[
      {
        backgroundColor: theme === 'dark' ? '#1c1e36' : '#ffffff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 16,
        gap: 10,
        borderWidth: 1,
        borderColor: theme === 'dark' ? '#2e3148' : '#e2e8f0',
      },
      style,
    ]}
  >
    <RNView style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#cbd5e1', alignSelf: 'center', marginBottom: 4 }} />
    {props.title ? (
      <RNText style={{ fontSize: 16, fontWeight: '700', color: theme === 'dark' ? '#f4f4ff' : '#16161d' }}>
        {props.title}
      </RNText>
    ) : null}
    {children}
  </RNView>
));

export const carouselRenderer = defineRenderer(CarouselComponent, ({ props, style, children }) => (
  <RNView style={[{ gap: 8 }, style]}>
    <RNScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ flexDirection: 'row', gap: 12 }}
    >
      {children}
    </RNScrollView>
    {props.showsIndicators ? (
      <RNView style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        <RNView style={{ width: 16, height: 5, borderRadius: 3, backgroundColor: '#6d4aff' }} />
        <RNView style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#cbd5e1' }} />
        <RNView style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#cbd5e1' }} />
      </RNView>
    ) : null}
  </RNView>
));

export const checkboxRenderer = defineRenderer(CheckboxComponent, ({ props, style, theme, nodeId, runtime }) => {
  const stored = runtime.inputValues[nodeId];
  const checked = stored !== undefined ? stored === 'true' : props.checked;
  return (
    <RNPressable
      onPress={() => runtime.onInputChange(nodeId, String(!checked))}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}
    >
      <RNView
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? props.color : '#94a3b8',
          backgroundColor: checked ? props.color : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <RNText style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>✓</RNText> : null}
      </RNView>
      <RNText style={{ fontSize: 14, color: theme === 'dark' ? '#f4f4ff' : '#16161d' }}>{props.label}</RNText>
    </RNPressable>
  );
});

export const selectRenderer = defineRenderer(SelectComponent, ({ props, style, theme, nodeId, runtime }) => {
  const options = props.options
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const current = runtime.inputValues[nodeId] ?? props.selected ?? '';
  const nextIndex = (options.indexOf(current) + 1) % Math.max(1, options.length);
  return (
    <RNPressable
      onPress={() => {
        if (options[nextIndex]) runtime.onInputChange(nodeId, options[nextIndex]!);
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: theme === 'dark' ? '#2e3148' : '#cbd5e1',
          backgroundColor: theme === 'dark' ? '#1c1e36' : '#ffffff',
          borderRadius: 10,
          paddingHorizontal: 12,
          paddingVertical: 10,
        },
        style,
      ]}
    >
      <RNText style={{ fontSize: 14, color: current ? (theme === 'dark' ? '#f4f4ff' : '#16161d') : '#94a3b8' }}>
        {current || props.placeholder}
      </RNText>
      <RNText style={{ fontSize: 12, color: '#64748b' }}>▾</RNText>
    </RNPressable>
  );
});
