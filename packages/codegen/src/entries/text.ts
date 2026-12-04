import { TextComponent } from '@dhoop/schema';
import { defineCodegen } from '../define';
import { attr } from '../jsx';

export const textCodegen = defineCodegen(TextComponent, ['Text'], ({ props, styleAttrs }) => ({
  tag: 'Text',
  attrs: [...styleAttrs, ...attr('numberOfLines', props.numberOfLines)],
  children: props.text === '' ? [] : [props.text],
}));
