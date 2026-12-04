import { ButtonComponent } from '@dhoop/schema';
import { defineCodegen } from '../define';
import { attr } from '../jsx';
import { mergeStyleAttrs } from '../styles';

export const buttonCodegen = defineCodegen(
  ButtonComponent,
  ['Pressable', 'Text'],
  ({ props, styleAttrs, children }) => ({
    tag: 'Pressable',
    attrs: [
      ...attr('disabled', props.disabled),
      props.navigateTo ? `onPress={() => navigate(${JSON.stringify(props.navigateTo)})}` : 'onPress={() => {}}',
      ...mergeStyleAttrs(styleAttrs, '{ padding: 10, borderRadius: 6, backgroundColor: "#ea580c" }'),
    ],
    children:
      children.length > 0
        ? children
        : [
            {
              tag: 'Text',
              attrs: [`style={{ textAlign: "center", color: ${JSON.stringify(props.color ?? '#ffffff')} }}`],
              children: [props.title],
            },
          ],
  }),
);
