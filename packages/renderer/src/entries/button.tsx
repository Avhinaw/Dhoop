import { Button as RNButton, View as RNView } from 'react-native';
import { ButtonComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

const noop = (): void => {};

// RN's Button ignores `style`, so the node's style goes on a wrapping View.
export const buttonRenderer = defineRenderer(ButtonComponent, ({ props, style }) => (
  <RNView style={style}>
    <RNButton title={props.title} color={props.color} disabled={props.disabled} onPress={noop} />
  </RNView>
));
