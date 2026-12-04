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
  parseSections,
} from '@dhoop/schema';
import { defineRenderer } from '../define';

const noop = (): void => {};

export const imageRenderer = defineRenderer(ImageComponent, ({ props, style }) =>
  props.source ? (
    <RNImage source={{ uri: props.source }} accessibilityLabel={props.accessibilityLabel} style={style} />
  ) : (
    <RNView
      accessibilityLabel={props.accessibilityLabel || 'Image placeholder'}
      style={[style, { alignItems: 'center', justifyContent: 'center', backgroundColor: '#e7e5e4' }]}
    >
      <RNText style={{ color: '#78716c' }}>Image</RNText>
    </RNView>
  ),
);

export const scrollViewRenderer = defineRenderer(ScrollViewComponent, ({ props, style, children }) => (
  <RNScrollView
    horizontal={props.horizontal}
    showsVerticalScrollIndicator={props.showsIndicators}
    showsHorizontalScrollIndicator={props.showsIndicators}
    contentContainerStyle={style}
  >
    {children}
  </RNScrollView>
));

export const pressableRenderer = defineRenderer(PressableComponent, ({ props, style, children }) => (
  <RNPressable disabled={props.disabled} onPress={noop} style={style}>
    {Children.count(children) > 0 ? children : <RNText>{props.title}</RNText>}
  </RNPressable>
));

export const switchRenderer = defineRenderer(SwitchComponent, ({ props, style }) => (
  <RNView style={[style, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
    <RNText>{props.label}</RNText>
    <RNSwitch value={props.value} disabled={props.disabled} onValueChange={noop} />
  </RNView>
));

export const flatListRenderer = defineRenderer(FlatListComponent, ({ props, style }) => {
  const data = props.items.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  return (
    <RNFlatList
      data={data}
      keyExtractor={(item, index) => `${index}-${item}`}
      renderItem={({ item }) => <RNText style={{ paddingVertical: 6 }}>{item}</RNText>}
      style={style}
    />
  );
});

export const sectionListRenderer = defineRenderer(SectionListComponent, ({ props, style }) => (
  <RNSectionList
    sections={parseSections(props.sections)}
    keyExtractor={(item, index) => `${index}-${item}`}
    renderSectionHeader={({ section }) => <RNText style={{ fontWeight: 'bold', paddingVertical: 4 }}>{section.title}</RNText>}
    renderItem={({ item }) => <RNText style={{ paddingVertical: 4 }}>{item}</RNText>}
    style={style}
  />
));

const alertColors = {
  info: { backgroundColor: '#eff6ff', borderColor: '#60a5fa' },
  success: { backgroundColor: '#f0fdf4', borderColor: '#4ade80' },
  warning: { backgroundColor: '#fffbeb', borderColor: '#fbbf24' },
  error: { backgroundColor: '#fef2f2', borderColor: '#f87171' },
};

export const alertRenderer = defineRenderer(AlertComponent, ({ props, style, children }) => (
  <RNView
    accessibilityRole="alert"
    style={[
      style,
      { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
      alertColors[props.severity],
    ]}
  >
    <RNText style={{ fontWeight: 'bold' }}>{props.title}</RNText>
    <RNText>{props.message}</RNText>
    {children}
  </RNView>
));

export const activityIndicatorRenderer = defineRenderer(ActivityIndicatorComponent, ({ props, style }) => (
  <RNView style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
    <RNActivityIndicator animating={props.animating} size={props.size} color={props.color} />
  </RNView>
));

export const modalRenderer = defineRenderer(ModalComponent, ({ props, style, children }) => (
  <RNView
    accessibilityLabel={props.visible ? 'Modal preview' : 'Modal hidden'}
    style={[
      style,
      {
        borderWidth: 1,
        borderColor: '#d6d3d1',
        minHeight: 72,
        justifyContent: 'center',
        opacity: props.visible ? 1 : 0.45,
      },
    ]}
  >
    <RNText style={{ fontWeight: 'bold' }}>{props.title}</RNText>
    {children}
  </RNView>
));
