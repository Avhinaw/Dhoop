import { z } from 'zod';
import { styleSchema, type NodeStyle } from './style';

export interface Node {
  id: string;
  type: string;
  props: Record<string, unknown>;
  style: NodeStyle;
  children: Node[];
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
  }),
);
