import { TextComponent } from '@dhoop/schema';
import { defineCodegen } from '../define';
import { attr, jsString } from '../jsx';

export const textCodegen = defineCodegen(TextComponent, ['Text'], ({ props, styleAttrs }) => {
  const hasVarTokens = props.text.includes('{{var:');
  const children =
    props.text === ''
      ? []
      : hasVarTokens
        ? [
            {
              expression: `(${jsString(props.text)}).replace(/\\{\\{var:([^}]+)\\}\\}/g, (_, id) => String(inputValues[id.trim()] ?? ''))`,
            },
          ]
        : [props.text];
  return {
    tag: 'Text',
    attrs: [...styleAttrs, ...attr('numberOfLines', props.numberOfLines)],
    children,
  };
});
