import { View as RNView } from 'react-native';
import { ViewComponent } from '@dhoop/schema';
import { defineRenderer } from '../define';

export const viewRenderer = defineRenderer(ViewComponent, ({ style, children }) => (
  <RNView style={style}>{children}</RNView>
));
