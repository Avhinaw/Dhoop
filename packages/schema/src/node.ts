import { z } from 'zod';
import { styleSchema, type NodeStyle } from './style';

export const apiDataBindingSchema = z.object({
  requestId: z.string().min(1),
  path: z.string(),
}).strict();

export type ApiDataBinding = z.infer<typeof apiDataBindingSchema>;

export interface Node {
  id: string;
  type: string;
  props: Record<string, unknown>;
  style: NodeStyle;
  children: Node[];
  bindings?: Record<string, ApiDataBinding>;
}

/**
 * Structural check only. Whether `type` exists and whether `props` fit that
 * type is checked against the registry in project.ts, which keeps this file
 * free of registry imports.
 */
export const nodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    props: z.record(z.string(), z.unknown()),
    style: styleSchema,
    children: z.array(nodeSchema),
    bindings: z.record(z.string(), apiDataBindingSchema).optional(),
  }),
);
