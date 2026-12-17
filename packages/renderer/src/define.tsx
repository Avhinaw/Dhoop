import type { ComponentType, ReactElement, ReactNode } from 'react';
import type { z } from 'zod';
import type { AppTheme, ComponentDefinition, LogicAction } from '@dhoop/schema';
import { ErrorPlaceholder } from './placeholder';
import type { RenderStyle } from './selection';

export interface RenderProps<TProps> {
  props: TProps;
  style: RenderStyle;
  children: ReactNode;
  theme: AppTheme;
  nodeId: string;
  runtime: RendererRuntime;
}

export interface RendererRuntime {
  apiData: Record<string, unknown>;
  variables?: Record<string, unknown>;
  inputValues: Record<string, string>;
  onInputChange: (nodeId: string, value: string) => void;
  onApiPress: (nodeId: string) => void;
  onNodePress?: (nodeId: string, action?: LogicAction) => void;
}

export interface RendererEntry {
  type: string;
  render: (
    rawProps: unknown,
    style: RenderStyle,
    children: ReactNode,
    theme: AppTheme,
    nodeId: string,
    runtime: RendererRuntime,
  ) => ReactElement;
}

/**
 * Pairs a schema component definition with its React Native implementation.
 * Props are re-validated here, so a bad tree shows a placeholder, not a crash.
 */
export function defineRenderer<TProps extends z.ZodType>(
  def: ComponentDefinition<TProps>,
  Component: ComponentType<RenderProps<z.infer<TProps>>>,
): RendererEntry {
  return {
    type: def.type,
    render(rawProps, style, children, theme, nodeId, runtime) {
      const parsed = def.propsSchema.safeParse(rawProps);
      if (!parsed.success) {
        const reason = parsed.error.issues[0]?.message ?? 'invalid props';
        return <ErrorPlaceholder message={`Invalid props for ${def.type}: ${reason}`} />;
      }
      return (
        <Component props={parsed.data} style={style} theme={theme} nodeId={nodeId} runtime={runtime}>
          {children}
        </Component>
      );
    },
  };
}
