import { Children } from 'react';
import {
  ActivityIndicator as RNActivityIndicator,
  FlatList as RNFlatList,
  Image as RNImage,
  Pressable as RNPressable,
  ScrollView as RNScrollView,
  SectionList as RNSectionList,
  Switch as RNSwitch,
  Text as RNText,
  TextInput as RNTextInput,
  View as RNView,
} from 'react-native';
import {
  ActivityIndicatorComponent,
  AlertComponent,
  FlatListComponent,
  ImageComponent,
  ModalComponent,
  PressableComponent,
  ScrollViewComponent,
  SectionListComponent,
  SwitchComponent,
  TextInputComponent,
  parseSections,
} from '@dhoop/schema';
import { defineRenderer } from '../define';

const noop = (): void => {};

export const imageRenderer = defineRenderer(ImageComponent, ({ props, style, theme, nodeId, runtime }) => {
  const content = props.source ? (
    <RNImage
      source={{ uri: props.source }}
      accessibilityLabel={props.accessibilityLabel}
      resizeMode={props.resizeMode}
      style={(style?.overflow === 'scroll' ? { ...style, overflow: 'hidden' } : style) as never}
    />
  ) : (
    <RNView
      accessibilityLabel={props.accessibilityLabel || 'Image placeholder'}
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme === 'dark' ? '#292524' : '#e7e5e4',
        },
        style,
      ]}
    >
      <RNText style={{ color: theme === 'dark' ? '#fafaf9' : '#78716c' }}>Image</RNText>
    </RNView>
  );
  if (runtime.onNodePress) {
    return (
      <RNPressable
        onPress={() => runtime.onNodePress?.(nodeId)}
        style={({ pressed }) => ({
          opacity: pressed ? 0.85 : 1,
        })}
      >
        {content}
      </RNPressable>
    );
  }
  return content;
});

export const textInputRenderer = defineRenderer(
  TextInputComponent,
  ({ props, style, nodeId, runtime }) => {
    const val = runtime.inputValues[nodeId] ?? props.defaultValue ?? '';
    let validationError: string | null = null;
    if (runtime.inputValues[nodeId] !== undefined) {
      if (props.required && val.trim().length === 0) {
        validationError = 'This field is required';
      } else if (props.minLength !== undefined && val.length < props.minLength) {
        validationError = `Must be at least ${props.minLength} characters`;
      } else if (props.pattern && val.length > 0) {
        try {
          if (!new RegExp(props.pattern).test(val)) validationError = 'Invalid format';
        } catch {
          // Ignore malformed regex from user input
        }
      }
    }
    return (
      <RNView style={{ gap: 4 }}>
        <RNTextInput
          value={val}
          onChangeText={(value) => runtime.onInputChange(nodeId, value)}
          placeholder={props.placeholder}
          multiline={props.multiline}
          secureTextEntry={props.secureTextEntry}
          style={[style, validationError ? { borderColor: '#ef4444' } : undefined]}
        />
        {validationError ? (
          <RNText style={{ color: '#ef4444', fontSize: 11 }}>{validationError}</RNText>
        ) : null}
      </RNView>
    );
  },
);

const SCROLL_CONTENT_KEYS = new Set([
  'alignItems',
  'justifyContent',
  'flexDirection',
  'flexWrap',
  'gap',
  'padding',
  'paddingHorizontal',
  'paddingVertical',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
]);

export const scrollViewRenderer = defineRenderer(ScrollViewComponent, ({ props, style, children }) => {
  const outerStyle: Record<string, unknown> = {};
  const contentStyle: Record<string, unknown> = {};
  for (const [k, v] of Object.entries((style ?? {}) as Record<string, unknown>)) {
    if (SCROLL_CONTENT_KEYS.has(k)) contentStyle[k] = v;
    else outerStyle[k] = v;
  }
  return (
    <RNScrollView
      horizontal={props.horizontal}
      showsVerticalScrollIndicator={props.showsIndicators}
      showsHorizontalScrollIndicator={props.showsIndicators}
      style={outerStyle}
      contentContainerStyle={{ flexGrow: 1, ...contentStyle }}
    >
      {children}
    </RNScrollView>
  );
});

export const pressableRenderer = defineRenderer(PressableComponent, ({ props, style, children, theme, nodeId, runtime }) => (
  <RNPressable disabled={props.disabled} onPress={() => {
    if (runtime.onNodePress) runtime.onNodePress(nodeId);
    else runtime.onApiPress(nodeId);
  }} style={style}>
    {Children.count(children) > 0 ? children : <RNText style={theme === 'dark' ? { color: '#fafaf9' } : undefined}>{props.title}</RNText>}
  </RNPressable>
));

export const switchRenderer = defineRenderer(SwitchComponent, ({ props, style, theme, nodeId, runtime }) => {
  const stored = runtime.inputValues[nodeId];
  const value = stored === undefined ? props.value : stored === 'true';
  return (
    <RNView style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>
      <RNText style={theme === 'dark' ? { color: '#fafaf9' } : undefined}>{props.label}</RNText>
      <RNSwitch
        value={value}
        disabled={props.disabled}
        onValueChange={(next) => runtime.onInputChange(nodeId, String(next))}
      />
    </RNView>
  );
});

export const flatListRenderer = defineRenderer(FlatListComponent, ({ props, style, theme }) => {
  const data = props.items.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  return (
    <RNFlatList
      data={data}
      keyExtractor={(item, index) => `${index}-${item}`}
      renderItem={({ item }) => (
        <RNText style={{ paddingVertical: 6, ...(theme === 'dark' ? { color: '#fafaf9' } : {}) }}>{item}</RNText>
      )}
      style={style}
    />
  );
});

export const sectionListRenderer = defineRenderer(SectionListComponent, ({ props, style, theme }) => (
  <RNSectionList
    sections={parseSections(props.sections)}
    keyExtractor={(item, index) => `${index}-${item}`}
    renderSectionHeader={({ section }) => (
      <RNText style={{ fontWeight: 'bold', paddingVertical: 4, ...(theme === 'dark' ? { color: '#fafaf9' } : {}) }}>
        {section.title}
      </RNText>
    )}
    renderItem={({ item }) => (
      <RNText style={{ paddingVertical: 4, ...(theme === 'dark' ? { color: '#fafaf9' } : {}) }}>{item}</RNText>
    )}
    style={style}
  />
));

const alertColors = {
  info: { backgroundColor: '#eff6ff', borderColor: '#60a5fa' },
  success: { backgroundColor: '#f0fdf4', borderColor: '#4ade80' },
  warning: { backgroundColor: '#fffbeb', borderColor: '#fbbf24' },
  error: { backgroundColor: '#fef2f2', borderColor: '#f87171' },
};

export const alertRenderer = defineRenderer(AlertComponent, ({ props, style, children, theme }) => (
  <RNView
    accessibilityRole="alert"
    style={[
      { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
      alertColors[props.severity],
      style,
    ]}
  >
    <RNText style={{ fontWeight: 'bold', ...(theme === 'dark' ? { color: '#fafaf9' } : {}) }}>{props.title}</RNText>
    <RNText style={theme === 'dark' ? { color: '#fafaf9' } : undefined}>{props.message}</RNText>
    {children}
  </RNView>
));

export const activityIndicatorRenderer = defineRenderer(ActivityIndicatorComponent, ({ props, style, theme }) => (
  <RNView style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
    <RNActivityIndicator animating={props.animating} size={props.size} color={props.color ?? (theme === 'dark' ? '#fafaf9' : undefined)} />
  </RNView>
));

export const modalRenderer = defineRenderer(ModalComponent, ({ props, style, children, theme }) => (
  <RNView
    accessibilityLabel={props.visible ? 'Modal preview' : 'Modal hidden'}
    style={[
      {
        borderWidth: 1,
        borderColor: '#d6d3d1',
        minHeight: 72,
        justifyContent: 'center',
      },
      style,
      props.visible ? undefined : { opacity: 0.45 },
    ]}
  >
    <RNText style={{ fontWeight: 'bold', ...(theme === 'dark' ? { color: '#fafaf9' } : {}) }}>{props.title}</RNText>
    {children}
  </RNView>
));
