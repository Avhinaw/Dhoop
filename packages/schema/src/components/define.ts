import type { z } from 'zod';
import type { NodeStyle } from '../style';

/** One editable field in the (future) property panel. */
export type PropertyField =
  | { kind: 'text'; key: string; label: string }
  | { kind: 'multiline'; key: string; label: string }
  | { kind: 'number'; key: string; label: string }
  | { kind: 'boolean'; key: string; label: string }
  | { kind: 'color'; key: string; label: string }
  | { kind: 'select'; key: string; label: string; options: readonly string[] };

export type ComponentCategory = 'Basic' | 'Layout' | 'Form' | 'Navigation' | 'Media' | 'Advanced';

export interface ComponentDefinition<TProps extends z.ZodType = z.ZodType> {
  type: string;
  label: string;
  category?: ComponentCategory;
  description?: string;
  platformSupport?: readonly ('android' | 'ios' | 'web')[];
  propsSchema: TProps;
  defaultProps: z.infer<TProps>;
  defaultStyle: NodeStyle;
  acceptsChildren: boolean;
  fields: PropertyField[];
}

/** Identity helper that makes TS check defaultProps against propsSchema. */
export function defineComponent<TProps extends z.ZodType>(
  def: ComponentDefinition<TProps>,
): ComponentDefinition<TProps> {
  return def;
}
