import { z } from 'zod';
import { nodeSchema, type ApiDataBinding, type Node } from './node';
import { getComponent } from './registry';
import {
  assetSchema,
  baasConnectorSchema,
  componentSymbolSchema,
  customCodeSchema,
  designTokensSchema,
  navigationSchema,
  projectMetadataSchema,
  projectVariableSchema,
} from './ir';
import { defaultProjectIr } from './ir';

// Bump when the tree format changes and add a migration for older versions.
export const CURRENT_SCHEMA_VERSION = 1 as const;
export const appThemeSchema = z.enum(['light', 'dark']);
export const apiMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
export const apiTriggerSchema = z.enum(['manual', 'screenLoad', 'press']);

export const apiRequestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  method: apiMethodSchema,
  url: z.string().min(1),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().optional(),
  screenId: z.string().min(1),
  trigger: apiTriggerSchema.default('manual'),
  triggerNodeId: z.string().optional(),
}).strict();

export const screenSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  root: nodeSchema,
});

const baseProjectSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  name: z.string().min(1).max(100),
  theme: appThemeSchema.optional(),
  metadata: projectMetadataSchema.optional(),
  designTokens: designTokensSchema.optional(),
  variables: z.array(projectVariableSchema).optional(),
  navigation: navigationSchema.optional(),
  assets: z.array(assetSchema).optional(),
  customCode: customCodeSchema.optional(),
  components: z.array(componentSymbolSchema).optional(),
  connectors: z.array(baasConnectorSchema).optional(),
  screens: z.array(screenSchema),
  apiRequests: z.array(apiRequestSchema).optional(),
  /** Editor-only logic diagram; the runnable form lives in node actions. */
  flow: z.unknown().optional(),
});

type Path = (string | number)[];

/** Registry-level checks: known type, valid props, children allowed, unique ids. */
export const projectSchema = baseProjectSchema.superRefine((project, ctx) => {
  const seenIds = new Set<string>();
  const screenIds = new Set<string>();
  const nodesById = new Map<string, Node>();
  const screenByNodeId = new Map<string, string>();
  const requestIds = new Set<string>();

  project.screens.forEach((screen, i) => {
    if (screenIds.has(screen.id)) {
      ctx.addIssue({ code: 'custom', path: ['screens', i, 'id'], message: `Duplicate screen id "${screen.id}"` });
    }
    screenIds.add(screen.id);
  });

  const visit = (node: Node, path: Path, screenId: string): void => {
    if (seenIds.has(node.id)) {
      ctx.addIssue({ code: 'custom', path: [...path, 'id'], message: `Duplicate id "${node.id}"` });
    }
    seenIds.add(node.id);
    nodesById.set(node.id, node);
    screenByNodeId.set(node.id, screenId);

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

    node.children.forEach((child, i) => visit(child, [...path, 'children', i], screenId));
  };

  project.screens.forEach((screen, i) => visit(screen.root, ['screens', i, 'root'], screen.id));

  const variableIds = new Set<string>();
  (project.variables ?? []).forEach((variable, i) => {
    if (variableIds.has(variable.id)) {
      ctx.addIssue({ code: 'custom', path: ['variables', i, 'id'], message: `Duplicate variable id "${variable.id}"` });
    }
    variableIds.add(variable.id);
  });

  if (project.navigation?.initialScreenId && !screenIds.has(project.navigation.initialScreenId)) {
    ctx.addIssue({
      code: 'custom',
      path: ['navigation', 'initialScreenId'],
      message: `Navigation initial screen "${project.navigation.initialScreenId}" does not exist`,
    });
  }
  (project.navigation?.routes ?? []).forEach((route, i) => {
    if (!screenIds.has(route.screenId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['navigation', 'routes', i, 'screenId'],
        message: `Navigation route screen "${route.screenId}" does not exist`,
      });
    }
  });

  const validateAction = (action: NonNullable<Node['actions']>[number], path: Path): void => {
    if (action.type === 'navigate' && (!action.screenId || !screenIds.has(action.screenId))) {
      ctx.addIssue({ code: 'custom', path: [...path, 'screenId'], message: `Logic navigation screen "${action.screenId ?? ''}" does not exist` });
    }
    if (action.type === 'apiRequest' && (!action.requestId || !requestIds.has(action.requestId))) {
      ctx.addIssue({ code: 'custom', path: [...path, 'requestId'], message: `Logic API request "${action.requestId ?? ''}" does not exist` });
    }
    if (action.type === 'setVariable' && (!action.variableId || !variableIds.has(action.variableId))) {
      ctx.addIssue({ code: 'custom', path: [...path, 'variableId'], message: `Logic variable "${action.variableId ?? ''}" does not exist` });
    }
  };

  project.apiRequests?.forEach((request, i) => {
    if (requestIds.has(request.id)) {
      ctx.addIssue({ code: 'custom', path: ['apiRequests', i, 'id'], message: `Duplicate API request id "${request.id}"` });
    }
    requestIds.add(request.id);

    if (!screenIds.has(request.screenId)) {
      ctx.addIssue({
        code: 'custom',
        path: ['apiRequests', i, 'screenId'],
        message: `Screen "${request.screenId}" not found`,
      });
    }

    if (request.trigger === 'press') {
      const triggerNode = request.triggerNodeId ? nodesById.get(request.triggerNodeId) : undefined;
      if (!triggerNode || !['Button', 'Pressable'].includes(triggerNode.type)) {
        ctx.addIssue({
          code: 'custom',
          path: ['apiRequests', i, 'triggerNodeId'],
          message: 'A press trigger must reference a Button or Pressable',
        });
      } else if (screenByNodeId.get(triggerNode.id) !== request.screenId) {
        ctx.addIssue({
          code: 'custom',
          path: ['apiRequests', i, 'triggerNodeId'],
          message: 'A press trigger must be on the request screen',
        });
      }
    }
  });

  const validBindingProps: Record<string, readonly string[]> = {
    Text: ['text'],
    Image: ['source'],
    FlatList: ['items'],
  };
  const validateBindings = (node: Node, path: Path): void => {
    const actionIds = new Set<string>();
    (node.actions ?? []).forEach((action, index) => {
      if (actionIds.has(action.id)) ctx.addIssue({ code: 'custom', path: [...path, 'actions', index, 'id'], message: `Duplicate logic action id "${action.id}"` });
      actionIds.add(action.id);
      validateAction(action, [...path, 'actions', index]);
    });
    (node.conditionalBehaviors ?? []).forEach((behavior, behaviorIndex) => {
      if (actionIds.has(behavior.id)) ctx.addIssue({ code: 'custom', path: [...path, 'conditionalBehaviors', behaviorIndex, 'id'], message: `Duplicate logic behavior id "${behavior.id}"` });
      actionIds.add(behavior.id);
      if (behavior.condition.requestId && !requestIds.has(behavior.condition.requestId)) ctx.addIssue({ code: 'custom', path: [...path, 'conditionalBehaviors', behaviorIndex, 'condition', 'requestId'], message: `Logic condition request "${behavior.condition.requestId}" does not exist` });
      if (behavior.condition.variableId && !variableIds.has(behavior.condition.variableId)) ctx.addIssue({ code: 'custom', path: [...path, 'conditionalBehaviors', behaviorIndex, 'condition', 'variableId'], message: `Logic condition variable "${behavior.condition.variableId}" does not exist` });
      behavior.actions.forEach((action, actionIndex) => validateAction(action, [...path, 'conditionalBehaviors', behaviorIndex, 'actions', actionIndex]));
    });
    for (const [property, binding] of Object.entries(node.bindings ?? {})) {
      if (!validBindingProps[node.type]?.includes(property)) {
        ctx.addIssue({
          code: 'custom',
          path: [...path, 'bindings', property],
          message: `Property "${property}" on ${node.type} cannot be API-bound`,
        });
      }
      if (!requestIds.has(binding.requestId)) {
        ctx.addIssue({
          code: 'custom',
          path: [...path, 'bindings', property, 'requestId'],
          message: `API request "${binding.requestId}" not found`,
        });
      }
    }
    if (node.visibilityCondition?.requestId && !requestIds.has(node.visibilityCondition.requestId)) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, 'visibilityCondition', 'requestId'],
        message: `API request "${node.visibilityCondition.requestId}" not found`,
      });
    }
    if (node.visibilityCondition?.variableId && !variableIds.has(node.visibilityCondition.variableId)) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, 'visibilityCondition', 'variableId'],
        message: `Variable "${node.visibilityCondition.variableId}" not found`,
      });
    }
    node.children.forEach((child, i) => validateBindings(child, [...path, 'children', i]));
  };
  project.screens.forEach((screen, i) => validateBindings(screen.root, ['screens', i, 'root']));
});

export type Screen = z.infer<typeof screenSchema>;
export type AppTheme = z.infer<typeof appThemeSchema>;
export type ApiRequest = z.infer<typeof apiRequestSchema>;
export type Project = z.infer<typeof baseProjectSchema>;
export type NormalizedProject = Omit<Project, 'metadata' | 'designTokens' | 'variables' | 'navigation' | 'assets' | 'customCode'> & {
  metadata: NonNullable<Project['metadata']>;
  designTokens: NonNullable<Project['designTokens']>;
  variables: NonNullable<Project['variables']>;
  navigation: NonNullable<Project['navigation']>;
  assets: NonNullable<Project['assets']>;
  customCode: NonNullable<Project['customCode']>;
};

/** Parse untrusted input into a Project. Throws a ZodError on failure. */
export function parseProject(input: unknown): NormalizedProject {
  const project = projectSchema.parse(input);
  return {
    ...defaultProjectIr,
    ...project,
    metadata: { ...defaultProjectIr.metadata, ...project.metadata },
    designTokens: { ...defaultProjectIr.designTokens, ...project.designTokens },
    navigation: { ...defaultProjectIr.navigation, ...project.navigation },
    customCode: { ...defaultProjectIr.customCode, ...project.customCode },
    variables: project.variables ?? [],
    assets: project.assets ?? [],
  };
}
