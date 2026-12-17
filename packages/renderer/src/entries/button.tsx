import { Children } from 'react';
import { Pressable as RNPressable, Text as RNText, type TextStyle } from 'react-native';
import { ButtonComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

const BUTTON_TEXT_KEYS = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textDecorationLine',
  'textTransform',
] as const;

function pickButtonTextStyle(style: Record<string, unknown> | undefined): TextStyle {
  if (!style) return {};
  const picked: Record<string, unknown> = {};
  for (const key of BUTTON_TEXT_KEYS) {
    if (style[key] !== undefined) picked[key] = style[key];
  }
  return picked as TextStyle;
}

export const buttonRenderer = defineRenderer(ButtonComponent, ({ props, style, children, nodeId, runtime }) => (
  <RNPressable
    disabled={props.disabled}
    onPress={() => {
      if (runtime.onNodePress) runtime.onNodePress(nodeId);
      else runtime.onApiPress(nodeId);
    }}
    style={[{ padding: 10, borderRadius: 6, backgroundColor: '#ea580c' }, style]}
  >
    {Children.count(children) > 0 ? (
      children
    ) : (
      <RNText style={[{ textAlign: 'center', color: props.color || '#ffffff' }, pickButtonTextStyle(style as Record<string, unknown> | undefined)]}>
        {props.title}
      </RNText>
    )}
  </RNPressable>
));
