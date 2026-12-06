import type { z } from 'zod';
import type { AppTheme, ComponentDefinition } from '@dhoop/schema';
import type { JsxChild, JsxElement } from './jsx';

export interface GenerateArgs<TProps> {
  props: TProps;
  /** Zero or one ready-made `style={...}` attribute, to spread into attrs. */
  styleAttrs: string[];
  /** Already-generated child elements. */
  children: JsxChild[];
  theme: AppTheme;
  nodeId: string;
}

export interface CodegenEntry {
  type: string;
  /** Names this component's output needs from 'react-native'. */
  imports: readonly string[];
  generate: (rawProps: unknown, styleAttrs: string[], children: JsxChild[], theme: AppTheme, nodeId: string) => JsxElement;
}

/** Pairs a schema component definition with the JSX it generates. */
export function defineCodegen<TProps extends z.ZodType>(
  def: ComponentDefinition<TProps>,
  imports: readonly string[],
  generate: (args: GenerateArgs<z.infer<TProps>>) => JsxElement,
): CodegenEntry {
  return {
    type: def.type,
    imports,
    generate: (rawProps, styleAttrs, children, theme, nodeId) =>
      generate({ props: def.propsSchema.parse(rawProps), styleAttrs, children, theme, nodeId }),
  };
}
