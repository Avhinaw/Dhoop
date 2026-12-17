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
import { defineCodegen } from '../define';
import { attr, type JsxChild, type JsxElement } from '../jsx';
import { mergeStyleAttrs } from '../styles';

export const imageCodegen = defineCodegen(ImageComponent, ['Image', 'Pressable', 'Text', 'View'], ({ props, styleAttrs, theme }) => {
  const imageNode: JsxElement = !props.source
    ? {
        tag: 'View',
        attrs: mergeStyleAttrs(
          styleAttrs,
          `{ alignItems: "center", justifyContent: "center", backgroundColor: ${JSON.stringify(theme === 'dark' ? '#292524' : '#e7e5e4')} }`,
        ),
        children: [
          {
            tag: 'Text',
            attrs: theme === 'dark' ? ['style={{ color: "#fafaf9" }}'] : [],
            children: ['Image'],
          },
        ],
      }
    : {
        tag: 'Image',
        attrs: [
          `source={{ uri: ${JSON.stringify(props.source)} }}`,
          ...attr('accessibilityLabel', props.accessibilityLabel),
          ...attr('resizeMode', props.resizeMode),
          ...styleAttrs,
        ],
        children: [],
      };
  if (props.navigateTo) {
    return {
      tag: 'Pressable',
      attrs: [`onPress={() => navigate(${JSON.stringify(props.navigateTo)})}`],
      children: [imageNode],
    };
  }
  return imageNode;
});

export const textInputCodegen = defineCodegen(
  TextInputComponent,
  ['TextInput'],
  ({ props, styleAttrs, nodeId }) => ({
    tag: 'TextInput',
    attrs: [
      ...attr('placeholder', props.placeholder),
      `value={inputValues[${JSON.stringify(nodeId)}] ?? ${JSON.stringify(props.defaultValue ?? '')}}`,
      `onChangeText={(value) => setInputValue(${JSON.stringify(nodeId)}, value)}`,
      ...attr('multiline', props.multiline),
      ...attr('secureTextEntry', props.secureTextEntry),
      ...styleAttrs,
    ],
    children: [],
  }),
);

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
  theme: 'light' | 'dark',
  styleAttrs: string[],
  children: JsxChild[],
): JsxElement {
  return {
    tag: 'Pressable',
    attrs: [
      ...attr('disabled', disabled),
      navigateTo ? `onPress={() => navigate(${JSON.stringify(navigateTo)})}` : 'onPress={() => {}}',
      ...styleAttrs,
    ],
    children:
      children.length > 0
        ? children
        : [
            {
              tag: 'Text',
              attrs: theme === 'dark' ? ['style={{ color: "#fafaf9" }}'] : [],
              children: [title],
            },
          ],
  };
}

export const pressableCodegen = defineCodegen(
  PressableComponent,
  ['Pressable', 'Text'],
  ({ props, styleAttrs, children, theme }) =>
    pressableElement(props.title, props.disabled, props.navigateTo, theme, styleAttrs, children),
);

export const switchCodegen = defineCodegen(SwitchComponent, ['Switch', 'Text', 'View'], ({ props, styleAttrs, theme }) => ({
  tag: 'View',
  attrs: mergeStyleAttrs(styleAttrs, '{ flexDirection: "row", alignItems: "center", gap: 12 }'),
  children: [
    { tag: 'Text', attrs: theme === 'dark' ? ['style={{ color: "#fafaf9" }}'] : [], children: [props.label] },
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

export const flatListCodegen = defineCodegen(FlatListComponent, ['FlatList', 'Text'], ({ props, styleAttrs, theme }) => ({
  tag: 'FlatList',
  attrs: [
    `data={${JSON.stringify(props.items.split(/\r?\n/).map((item) => item.trim()).filter(Boolean))}}`,
    'keyExtractor={(item, index) => `${index}-${item}`}',
    theme === 'dark'
      ? 'renderItem={({ item }) => <Text style={{ color: "#fafaf9" }}>{item}</Text>}'
      : 'renderItem={({ item }) => <Text>{item}</Text>}',
    ...styleAttrs,
  ],
  children: [],
}));

export const sectionListCodegen = defineCodegen(
  SectionListComponent,
  ['SectionList', 'Text'],
  ({ props, styleAttrs, theme }) => ({
    tag: 'SectionList',
    attrs: [
      `sections={${JSON.stringify(parseSections(props.sections))}}`,
      'keyExtractor={(item, index) => `${index}-${item}`}',
      theme === 'dark'
        ? 'renderSectionHeader={({ section }) => <Text style={{ fontWeight: "bold", color: "#fafaf9" }}>{section.title}</Text>}'
        : 'renderSectionHeader={({ section }) => <Text style={{ fontWeight: "bold" }}>{section.title}</Text>}',
      theme === 'dark'
        ? 'renderItem={({ item }) => <Text style={{ color: "#fafaf9" }}>{item}</Text>}'
        : 'renderItem={({ item }) => <Text>{item}</Text>}',
      ...styleAttrs,
    ],
    children: [],
  }),
);

const alertColors = {
  info: { backgroundColor: '#eff6ff', borderColor: '#60a5fa' },
  success: { backgroundColor: '#f0fdf4', borderColor: '#4ade80' },
  warning: { backgroundColor: '#fffbeb', borderColor: '#fbbf24' },
  error: { backgroundColor: '#fef2f2', borderColor: '#f87171' },
};

export const alertCodegen = defineCodegen(
  AlertComponent,
  ['Text', 'View'],
  ({ props, styleAttrs, children, theme }) => ({
    tag: 'View',
    attrs: [
      'accessibilityRole="alert"',
      ...mergeStyleAttrs(
        styleAttrs,
        `{ ...${JSON.stringify(alertColors[props.severity])}, borderWidth: 1, padding: 12, borderRadius: 8, gap: 4 }`,
      ),
    ],
    children: [
      {
        tag: 'Text',
        attrs: [theme === 'dark' ? 'style={{ fontWeight: "bold", color: "#fafaf9" }}' : 'style={{ fontWeight: "bold" }}'],
        children: [props.title],
      },
      { tag: 'Text', attrs: theme === 'dark' ? ['style={{ color: "#fafaf9" }}'] : [], children: [props.message] },
      ...children,
    ],
  }),
);

export const activityIndicatorCodegen = defineCodegen(
  ActivityIndicatorComponent,
  ['ActivityIndicator', 'View'],
  ({ props, styleAttrs, theme }) => ({
    tag: 'View',
    attrs: mergeStyleAttrs(styleAttrs, '{ alignItems: "center", justifyContent: "center" }'),
    children: [{
      tag: 'ActivityIndicator',
      attrs: [
        ...attr('animating', props.animating),
        ...attr('size', props.size),
        ...attr('color', props.color ?? (theme === 'dark' ? '#fafaf9' : undefined)),
      ],
      children: [],
    }],
  }),
);

export const modalCodegen = defineCodegen(ModalComponent, ['Modal', 'Text', 'View'], ({ props, styleAttrs, children, theme }) => ({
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
          attrs: mergeStyleAttrs(
            styleAttrs,
            '{ borderWidth: 1, borderColor: "#d6d3d1", minHeight: 72, justifyContent: "center" }',
          ),
          children: [
            {
              tag: 'Text',
              attrs: theme === 'dark' ? ['style={{ color: "#fafaf9" }}'] : [],
              children: [props.title],
            },
            ...children,
          ],
        },
      ],
    },
  ],
}));
