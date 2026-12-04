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
import { defineCodegen } from '../define';
import { attr, type JsxElement } from '../jsx';
import { mergeStyleAttrs } from '../styles';

export const imageCodegen = defineCodegen(ImageComponent, ['Image', 'Text', 'View'], ({ props, styleAttrs }) => {
  if (!props.source) {
    return {
      tag: 'View',
      attrs: styleAttrs,
      children: [{ tag: 'Text', attrs: [], children: ['Image'] }],
    };
  }
  return {
    tag: 'Image',
    attrs: [
      `source={{ uri: ${JSON.stringify(props.source)} }}`,
      ...attr('accessibilityLabel', props.accessibilityLabel),
      ...styleAttrs,
    ],
    children: [],
  };
});

export const scrollViewCodegen = defineCodegen(
  ScrollViewComponent,
  ['ScrollView'],
  ({ props, styleAttrs, children }) => ({
    tag: 'ScrollView',
    attrs: [
      ...attr('horizontal', props.horizontal),
      ...attr('showsVerticalScrollIndicator', props.showsIndicators),
      ...attr('showsHorizontalScrollIndicator', props.showsIndicators),
      ...styleAttrs,
    ],
    children,
  }),
);

function pressableElement(
  title: string,
  disabled: boolean | undefined,
  navigateTo: string | undefined,
  styleAttrs: string[],
  children: JsxElement[],
): JsxElement {
  return {
    tag: 'Pressable',
    attrs: [
      ...attr('disabled', disabled),
      navigateTo ? `onPress={() => navigate(${JSON.stringify(navigateTo)})}` : 'onPress={() => {}}',
      ...styleAttrs,
    ],
    children: children.length > 0 ? children : [{ tag: 'Text', attrs: [], children: [title] }],
  };
}

export const pressableCodegen = defineCodegen(
  PressableComponent,
  ['Pressable', 'Text'],
  ({ props, styleAttrs, children }) =>
    pressableElement(props.title, props.disabled, props.navigateTo, styleAttrs, children),
);

export const switchCodegen = defineCodegen(SwitchComponent, ['Switch', 'Text', 'View'], ({ props, styleAttrs }) => ({
  tag: 'View',
  attrs: styleAttrs,
  children: [
    { tag: 'Text', attrs: [], children: [props.label] },
    {
      tag: 'Switch',
      attrs: [
        ...attr('value', props.value),
        ...attr('disabled', props.disabled),
        'onValueChange={() => {}}',
      ],
      children: [],
    },
  ],
}));

export const flatListCodegen = defineCodegen(FlatListComponent, ['FlatList', 'Text'], ({ props, styleAttrs }) => ({
  tag: 'FlatList',
  attrs: [
    `data={${JSON.stringify(props.items.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))}}`,
    'keyExtractor={(item, index) => `${index}-${item}`}',
    'renderItem={({ item }) => <Text>{item}</Text>}',
    ...styleAttrs,
  ],
  children: [],
}));

export const sectionListCodegen = defineCodegen(
  SectionListComponent,
  ['SectionList', 'Text'],
  ({ props, styleAttrs }) => ({
    tag: 'SectionList',
    attrs: [
      `sections={${JSON.stringify(parseSections(props.sections))}}`,
      'keyExtractor={(item, index) => `${index}-${item}`}',
      'renderSectionHeader={({ section }) => <Text>{section.title}</Text>}',
      'renderItem={({ item }) => <Text>{item}</Text>}',
      ...styleAttrs,
    ],
    children: [],
  }),
);

const alertColors = {
  info: '#dbeafe',
  success: '#dcfce7',
  warning: '#fef3c7',
  error: '#fee2e2',
};

export const alertCodegen = defineCodegen(
  AlertComponent,
  ['Text', 'View'],
  ({ props, styleAttrs, children }) => ({
    tag: 'View',
    attrs: [
      'accessibilityRole="alert"',
      ...mergeStyleAttrs(
        styleAttrs,
        `{ backgroundColor: ${JSON.stringify(alertColors[props.severity])}, borderWidth: 1, borderColor: ${JSON.stringify(alertColors[props.severity])}, padding: 12, borderRadius: 8 }`,
      ),
    ],
    children: [
      { tag: 'Text', attrs: ['style={{ fontWeight: "bold" }}'], children: [props.title] },
      { tag: 'Text', attrs: [], children: [props.message] },
      ...children,
    ],
  }),
);

export const activityIndicatorCodegen = defineCodegen(
  ActivityIndicatorComponent,
  ['ActivityIndicator'],
  ({ props, styleAttrs }) => ({
    tag: 'ActivityIndicator',
    attrs: [
      ...attr('animating', props.animating),
      ...attr('size', props.size),
      ...attr('color', props.color),
      ...styleAttrs,
    ],
    children: [],
  }),
);

export const modalCodegen = defineCodegen(ModalComponent, ['Modal', 'Text', 'View'], ({ props, styleAttrs, children }) => ({
  tag: 'Modal',
  attrs: [
    ...attr('visible', props.visible),
    'transparent',
    'animationType="fade"',
    'onRequestClose={() => {}}',
  ],
  children: [
    {
      tag: 'View',
      attrs: ['style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.35)" }}'],
      children: [
        {
          tag: 'View',
          attrs: styleAttrs,
          children: [{ tag: 'Text', attrs: [], children: [props.title] }, ...children],
        },
      ],
    },
  ],
}));
