import { Children } from 'react';
import { Pressable as RNPressable, Text as RNText } from 'react-native';
import { ButtonComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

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
      <RNText style={{ textAlign: 'center', color: props.color || '#ffffff' }}>{props.title}</RNText>
    )}
  </RNPressable>
));
