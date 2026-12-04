import { ButtonComponent } from '@dhoop/schema';
import { defineCodegen } from '../define';
import { attr } from '../jsx';

// Mirrors the renderer: RN's Button ignores `style`, so the node's style sits on a wrapping View.
export const buttonCodegen = defineCodegen(
  ButtonComponent,
  ['Button', 'View'],
  ({ props, styleAttrs }) => ({
    tag: 'View',
    attrs: styleAttrs,
    children: [
      {
        tag: 'Button',
        attrs: [
          ...attr('title', props.title),
          ...attr('color', props.color),
          ...attr('disabled', props.disabled),
          'onPress={() => {}}',
        ],
        children: [],
      },
    ],
  }),
);
