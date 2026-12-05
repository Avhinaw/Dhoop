import { z } from 'zod';
import { nodeSchema, type Node } from './node';
import { getComponent } from './registry';

// Bump when the tree format changes and add a migration for older versions.
export const CURRENT_SCHEMA_VERSION = 1 as const;
export const appThemeSchema = z.enum(['light', 'dark']);

export const screenSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  root: nodeSchema,
});

const baseProjectSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  name: z.string().min(1).max(100),
  theme: appThemeSchema.optional(),
  screens: z.array(screenSchema),
});

type Path = (string | number)[];

/** Registry-level checks: known type, valid props, children allowed, unique ids. */
export const projectSchema = baseProjectSchema.superRefine((project, ctx) => {
  const seenIds = new Set<string>();
  const screenIds = new Set<string>();

  project.screens.forEach((screen, i) => {
    if (screenIds.has(screen.id)) {
      ctx.addIssue({ code: 'custom', path: ['screens', i, 'id'], message: `Duplicate screen id "${screen.id}"` });
    }
    screenIds.add(screen.id);
  });

  const visit = (node: Node, path: Path): void => {
    if (seenIds.has(node.id)) {
      ctx.addIssue({ code: 'custom', path: [...path, 'id'], message: `Duplicate id "${node.id}"` });
    }
    seenIds.add(node.id);

    const def = getComponent(node.type);
    if (!def) {
      ctx.addIssue({ code: 'custom', path: [...path, 'type'], message: `Unknown component type "${node.type}"` });
    } else {
      const result = def.propsSchema.safeParse(node.props);
      if (!result.success) {
        for (const issue of result.error.issues) {
          ctx.addIssue({ code: 'custom', path: [...path, 'props', ...issue.path.map(String)], message: issue.message });
        }
      }
      const navigateTo = node.props.navigateTo;
      if (typeof navigateTo === 'string' && !screenIds.has(navigateTo)) {
        ctx.addIssue({
          code: 'custom',
          path: [...path, 'props', 'navigateTo'],
          message: `Navigation target "${navigateTo}" does not exist`,
        });
      }
      if (!def.acceptsChildren && node.children.length > 0) {
        ctx.addIssue({ code: 'custom', path: [...path, 'children'], message: `${node.type} cannot have children` });
      }
    }

    node.children.forEach((child, i) => visit(child, [...path, 'children', i]));
  };

  project.screens.forEach((screen, i) => visit(screen.root, ['screens', i, 'root']));
});

export type Screen = z.infer<typeof screenSchema>;
export type AppTheme = z.infer<typeof appThemeSchema>;
export type Project = z.infer<typeof baseProjectSchema>;

/** Parse untrusted input into a Project. Throws a ZodError on failure. */
export function parseProject(input: unknown): Project {
  return projectSchema.parse(input);
}
