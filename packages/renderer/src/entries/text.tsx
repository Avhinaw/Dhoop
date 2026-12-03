import { Text as RNText } from 'react-native';
import { TextComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

export const textRenderer = defineRenderer(TextComponent, ({ props, style }) => (
  <RNText style={style} numberOfLines={props.numberOfLines}>
    {props.text}
  </RNText>
));
