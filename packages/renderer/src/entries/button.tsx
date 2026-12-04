import { Children } from 'react';
import { Pressable as RNPressable, Text as RNText } from 'react-native';
import { ButtonComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

const noop = (): void => {};

export const buttonRenderer = defineRenderer(ButtonComponent, ({ props, style, children }) => (
  <RNPressable disabled={props.disabled} onPress={noop} style={[style, { padding: 10, borderRadius: 6, backgroundColor: '#ea580c' }]}>
    {Children.count(children) > 0 ? (
      children
    ) : (
      <RNText style={{ textAlign: 'center', color: props.color || '#ffffff' }}>{props.title}</RNText>
    )}
  </RNPressable>
));
