import { produce } from 'immer';
import {
  createNode,
  isSelfOrDescendant,
  locateNode,
  projectSchema,
  type AppTheme,
  type ApiDataBinding,
  type ApiRequest,
  type ApiVisibilityCondition,
  type Node,
  type NodeAnimation,
  type ConditionalBehavior,
  type LogicAction,
  type Project,
} from '@dhoop/schema';

export type EditResult = { ok: true; project: Project } | { ok: false; error: string };

/**
 * The single choke point for edits: run a recipe on a draft, then re-validate the
 * whole project with Zod. An invalid result is rejected and the input is untouched.
 * A recipe may return a message to abort early.
 */
function edit(project: Project, recipe: (draft: Project) => string | void): EditResult {
  let aborted: string | undefined;
  const next = produce(project, (draft) => {
    aborted = recipe(draft) ?? undefined;
  });
  if (aborted !== undefined) return { ok: false, error: aborted };

  const check = projectSchema.safeParse(next);
  if (!check.success) {
    // The message alone reads best in the UI; the failing node is already known to the caller.
    return { ok: false, error: check.error.issues[0]?.message ?? 'Invalid project' };
  }
  return { ok: true, project: next };
}

/** Appends to the parent's children, or inserts at `index`. */
export function addNode(
  project: Project,
  parentId: string,
  type: string,
  id: string,
  index?: number,
): EditResult {
  return edit(project, (draft) => {
    const parent = locateNode(draft, parentId)?.node;
    if (!parent) return `Node "${parentId}" not found`;
    let node;
    try {
      node = createNode(type, id);
    } catch (e) {
      return e instanceof Error ? e.message : 'Could not create node';
    }
    parent.children.splice(index ?? parent.children.length, 0, node);
  });
}

/** Merges `patch` into the node's props; an `undefined` value removes that prop. */
export function updateProps(project: Project, nodeId: string, patch: Record<string, unknown>): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete node.props[key];
      else node.props[key] = value;
    }
  });
}

/** Merges `patch` into the node's style; an `undefined` value removes that style key. */
export function updateStyle(project: Project, nodeId: string, patch: Record<string, unknown>): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    // Keys/values are unchecked here on purpose: the schema re-validates the result.
    const style: Record<string, unknown> = node.style;
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete style[key];
      else style[key] = value;
    }
  });
}

export function updateAnimation(project: Project, nodeId: string, animation: NodeAnimation | null): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    if (animation === null) delete node.animation;
    else node.animation = animation;
  });
}

export function updateLogic(
  project: Project,
  nodeId: string,
  actions: LogicAction[],
  conditionalBehaviors: ConditionalBehavior[],
): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    if (actions.length > 0) node.actions = actions;
    else delete node.actions;
    if (conditionalBehaviors.length > 0) node.conditionalBehaviors = conditionalBehaviors;
    else delete node.conditionalBehaviors;
  });
}

export function deleteNode(project: Project, nodeId: string): EditResult {
  return edit(project, (draft) => {
    const found = locateNode(draft, nodeId);
    if (!found) return `Node "${nodeId}" not found`;
    if (!found.parent) return "A screen's root node can't be deleted";
    const removedIds = collectNodeIds(found.node);
    found.parent.children.splice(found.index, 1);
    draft.apiRequests?.forEach((request) => {
      if (request.triggerNodeId && removedIds.has(request.triggerNodeId)) {
        request.trigger = 'manual';
        delete request.triggerNodeId;
      }
    });
  });
}

/** `index` is the position among the new parent's children after the node is removed. */
export function moveNode(project: Project, nodeId: string, newParentId: string, index?: number): EditResult {
  return edit(project, (draft) => {
    const found = locateNode(draft, nodeId);
    if (!found) return `Node "${nodeId}" not found`;
    if (!found.parent) return "A screen's root node can't be moved";
    if (isSelfOrDescendant(found.node, newParentId)) return "Can't move a node into itself";

    const newParent = locateNode(draft, newParentId)?.node;
    if (!newParent) return `Node "${newParentId}" not found`;
    const targetScreenId = draft.screens.find((screen) => isSelfOrDescendant(screen.root, newParentId))?.id;
    const movedIds = collectNodeIds(found.node);

    found.parent.children.splice(found.index, 1);
    const at = Math.min(Math.max(index ?? newParent.children.length, 0), newParent.children.length);
    newParent.children.splice(at, 0, found.node);
    if (targetScreenId) {
      draft.apiRequests?.forEach((request) => {
        if (request.triggerNodeId && movedIds.has(request.triggerNodeId)) request.screenId = targetScreenId;
      });
    }
  });
}

/** Inserts an already-built subtree (a block or a duplicate) under the parent. */
export function insertNode(project: Project, parentId: string, node: Node, index?: number): EditResult {
  return edit(project, (draft) => {
    const parent = locateNode(draft, parentId)?.node;
    if (!parent) return `Node "${parentId}" not found`;
    parent.children.splice(index ?? parent.children.length, 0, node);
  });
}

/** Replaces the node with a View that contains it. */
export function wrapNode(project: Project, nodeId: string, wrapperId: string): EditResult {
  return edit(project, (draft) => {
    const found = locateNode(draft, nodeId);
    if (!found) return `Node "${nodeId}" not found`;
    if (!found.parent) return "A screen's root node can't be wrapped";
    const wrapper = createNode('View', wrapperId);
    wrapper.children = [found.node];
    found.parent.children[found.index] = wrapper;
  });
}

export function addScreen(project: Project, screenId: string, rootId: string, name: string): EditResult {
  return edit(project, (draft) => {
    if (draft.screens.some((screen) => screen.id === screenId)) return `Screen "${screenId}" already exists`;
    const root = createNode('View', rootId);
    root.style.flex = 1;
    draft.screens.push({ id: screenId, name, root });
  });
}

export function renameScreen(project: Project, screenId: string, name: string): EditResult {
  return edit(project, (draft) => {
    const screen = draft.screens.find((item) => item.id === screenId);
    if (!screen) return `Screen "${screenId}" not found`;

    const normalizedName = name.trim();
    if (!normalizedName) return 'Screen name cannot be empty';
    if (
      draft.screens.some(
        (item) => item.id !== screenId && item.name.toLowerCase() === normalizedName.toLowerCase(),
      )
    ) {
      return `A screen named "${normalizedName}" already exists`;
    }

    screen.name = normalizedName;
  });
}

export function addApiRequest(project: Project, request: ApiRequest): EditResult {
  return edit(project, (draft) => {
    const requests = (draft.apiRequests ??= []);
    if (requests.some((item) => item.id === request.id)) return `API request "${request.id}" already exists`;
    requests.push(request);
  });
}

export function updateApiRequest(project: Project, request: ApiRequest): EditResult {
  return edit(project, (draft) => {
    const index = draft.apiRequests?.findIndex((item) => item.id === request.id) ?? -1;
    if (index < 0 || !draft.apiRequests) return `API request "${request.id}" not found`;
    draft.apiRequests[index] = request;
  });
}

function clearBindings(node: Node, requestId: string): void {
  for (const [property, binding] of Object.entries(node.bindings ?? {})) {
    if (binding.requestId === requestId) delete node.bindings?.[property];
  }
  if (node.visibilityCondition?.requestId === requestId) delete node.visibilityCondition;
  node.children.forEach((child) => clearBindings(child, requestId));
}

function collectNodeIds(node: Node): Set<string> {
  return new Set([node.id, ...node.children.flatMap((child) => [...collectNodeIds(child)])]);
}

export function deleteApiRequest(project: Project, requestId: string): EditResult {
  return edit(project, (draft) => {
    const requests = draft.apiRequests;
    const index = requests?.findIndex((item) => item.id === requestId) ?? -1;
    if (index < 0 || !requests) return `API request "${requestId}" not found`;
    requests.splice(index, 1);
    draft.screens.forEach((screen) => clearBindings(screen.root, requestId));
  });
}

export function bindApiData(
  project: Project,
  nodeId: string,
  property: string,
  binding: ApiDataBinding | null,
): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    if (!binding) {
      delete node.bindings?.[property];
      if (node.bindings && Object.keys(node.bindings).length === 0) delete node.bindings;
      return;
    }
    node.bindings ??= {};
    node.bindings[property] = binding;
  });
}

export function setVisibilityCondition(
  project: Project,
  nodeId: string,
  condition: ApiVisibilityCondition | null,
): EditResult {
  return edit(project, (draft) => {
    const node = locateNode(draft, nodeId)?.node;
    if (!node) return `Node "${nodeId}" not found`;
    if (condition) node.visibilityCondition = condition;
    else delete node.visibilityCondition;
  });
}

export function deleteScreen(project: Project, screenId: string): EditResult {
  return edit(project, (draft) => {
    if (draft.screens.length <= 1) return 'The last screen cannot be deleted';
    const index = draft.screens.findIndex((screen) => screen.id === screenId);
    if (index < 0) return `Screen "${screenId}" not found`;
    const screenToDelete = draft.screens[index];
    if (!screenToDelete) return `Screen "${screenId}" not found`;
    const removedNodeIds = collectNodeIds(screenToDelete.root);
    draft.screens.splice(index, 1);
    const removedRequests = (draft.apiRequests ?? []).filter((request) => request.screenId === screenId);
    if (draft.apiRequests) {
      draft.apiRequests = draft.apiRequests.filter((request) => request.screenId !== screenId);
    }
    removedRequests.forEach((request) => {
      draft.screens.forEach((screen) => clearBindings(screen.root, request.id));
    });
    draft.apiRequests?.forEach((request) => {
      if (request.triggerNodeId && removedNodeIds.has(request.triggerNodeId)) {
        request.trigger = 'manual';
        delete request.triggerNodeId;
      }
    });

    const clearNavigation = (node: Node): void => {
      if (node.props.navigateTo === screenId) delete node.props.navigateTo;
      node.children.forEach(clearNavigation);
    };
    draft.screens.forEach((screen) => clearNavigation(screen.root));
  });
}

export function setTheme(project: Project, theme: AppTheme): EditResult {
  return edit(project, (draft) => {
    draft.theme = theme;
  });
}

export interface AiPatchOperationInput {
  type: 'updateProps' | 'updateStyle' | 'addNode' | 'removeNode' | 'moveNode' | 'replaceNode' | 'updateLogic';
  targetId: string;
  patch?: Record<string, unknown>;
  node?: Node;
  index?: number;
  newParentId?: string;
  actions?: LogicAction[];
  conditionalBehaviors?: ConditionalBehavior[];
}

const VALID_VAR_ID_RE = /^[A-Za-z][A-Za-z0-9_-]*$/;

/**
 * Ensures any variableId referenced by AI-generated nodes or logic exists in `draft.variables`,
 * inferring a sensible initial type/value so `projectSchema` validation never rejects new state.
 */
function ensureAiVariables(
  draft: Project,
  nodes: Node[],
  extraActions: LogicAction[] = [],
  extraBehaviors: ConditionalBehavior[] = [],
): void {
  const existing = new Set((draft.variables ?? []).map((v) => v.id));
  const inferred = new Map<string, { valueType: 'string' | 'number' | 'boolean'; initialValue: unknown }>();

  const recordVar = (id: string | undefined, valueType: 'string' | 'number' | 'boolean', initialValue: unknown) => {
    if (!id || existing.has(id) || !VALID_VAR_ID_RE.test(id) || id.length > 100) return;
    if (!inferred.has(id)) {
      inferred.set(id, { valueType, initialValue });
    }
  };

  const scanAction = (action: LogicAction) => {
    if (!action.variableId) return;
    if (action.type === 'incrementVariable' || action.type === 'decrementVariable') {
      recordVar(action.variableId, 'number', 0);
    } else if (action.type === 'toggleVariable') {
      recordVar(action.variableId, 'boolean', false);
    } else if (action.type === 'setVariable') {
      if (typeof action.value === 'number') recordVar(action.variableId, 'number', 0);
      else if (typeof action.value === 'boolean') recordVar(action.variableId, 'boolean', false);
      else recordVar(action.variableId, 'string', '');
    } else {
      recordVar(action.variableId, 'string', '');
    }
  };

  const scanBehavior = (beh: ConditionalBehavior) => {
    recordVar(beh.condition.variableId, 'string', '');
    beh.actions.forEach(scanAction);
  };

  const scanNode = (node: Node) => {
    if (node.visibilityCondition?.variableId) {
      recordVar(node.visibilityCondition.variableId, 'string', '');
    }
    node.actions?.forEach(scanAction);
    node.conditionalBehaviors?.forEach(scanBehavior);
    node.children.forEach(scanNode);
  };

  nodes.forEach(scanNode);
  extraActions.forEach(scanAction);
  extraBehaviors.forEach(scanBehavior);

  if (inferred.size > 0) {
    const nextVars = [...(draft.variables ?? [])];
    for (const [id, spec] of inferred) {
      nextVars.push({
        id,
        name: id,
        scope: 'app',
        valueType: spec.valueType,
        initialValue: spec.initialValue,
      });
    }
    draft.variables = nextVars;
  }
}

/** Inserts an AI-generated node and auto-provisions any new variables referenced by its logic. */
export function insertAiNode(project: Project, parentId: string, node: Node, index?: number): EditResult {
  return edit(project, (draft) => {
    const parent = locateNode(draft, parentId)?.node;
    if (!parent) return `Parent node "${parentId}" not found`;
    ensureAiVariables(draft, [node]);
    const at = Math.min(Math.max(index ?? parent.children.length, 0), parent.children.length);
    parent.children.splice(at, 0, node);
  });
}

/** Auto-provisions any new variables referenced by AI-generated screens in app mode. */
export function prepareAiAppProject(project: Project, screens: Project['screens']): Project {
  const next: Project = {
    ...project,
    screens,
    variables: [...(project.variables ?? [])],
  };
  ensureAiVariables(next, screens.map((s) => s.root));
  return next;
}

/** Applies a batch of AI-generated patch operations atomically with full schema validation. */
export function applyAiOperations(project: Project, operations: AiPatchOperationInput[]): EditResult {
  if (operations.length === 0) return { ok: false, error: 'No AI operations to apply' };
  return edit(project, (draft) => {
    for (const op of operations) {
      if (op.type === 'updateProps') {
        const node = locateNode(draft, op.targetId)?.node;
        if (!node) return `Node "${op.targetId}" not found`;
        for (const [key, value] of Object.entries(op.patch ?? {})) {
          if (value === undefined) delete node.props[key];
          else node.props[key] = value;
        }
      } else if (op.type === 'updateStyle') {
        const node = locateNode(draft, op.targetId)?.node;
        if (!node) return `Node "${op.targetId}" not found`;
        const style: Record<string, unknown> = node.style;
        for (const [key, value] of Object.entries(op.patch ?? {})) {
          if (value === undefined) delete style[key];
          else style[key] = value;
        }
      } else if (op.type === 'addNode') {
        const parent = locateNode(draft, op.targetId)?.node;
        if (!parent) return `Parent node "${op.targetId}" not found`;
        if (!op.node) return 'addNode operation is missing "node"';
        ensureAiVariables(draft, [op.node]);
        if (op.index !== undefined) {
          const at = Math.max(0, Math.min(op.index, parent.children.length));
          parent.children.splice(at, 0, op.node);
        } else {
          parent.children.push(op.node);
        }
      } else if (op.type === 'removeNode') {
        const found = locateNode(draft, op.targetId);
        if (!found) return `Node "${op.targetId}" not found`;
        if (!found.parent) return "A screen's root node can't be deleted";
        found.parent.children.splice(found.index, 1);
      } else if (op.type === 'moveNode') {
        const found = locateNode(draft, op.targetId);
        if (!found) return `Node "${op.targetId}" not found`;
        if (!found.parent) return "A screen's root node can't be moved";
        const destParentId = op.newParentId ?? found.parent.id;
        const destParent = locateNode(draft, destParentId)?.node;
        if (!destParent) return `Target parent "${destParentId}" not found`;
        if (isSelfOrDescendant(found.node, destParentId)) {
          return `Cannot move "${op.targetId}" inside itself or its descendant`;
        }
        const [moved] = found.parent.children.splice(found.index, 1);
        if (!moved) return `Node "${op.targetId}" could not be moved`;
        const at =
          op.index !== undefined
            ? Math.max(0, Math.min(op.index, destParent.children.length))
            : destParent.children.length;
        destParent.children.splice(at, 0, moved);
      } else if (op.type === 'replaceNode') {
        const found = locateNode(draft, op.targetId);
        if (!found) return `Node "${op.targetId}" not found`;
        if (!found.parent) return "A screen's root node can't be replaced directly";
        if (!op.node) return 'replaceNode operation is missing "node"';
        ensureAiVariables(draft, [op.node]);
        found.parent.children[found.index] = op.node;
      } else if (op.type === 'updateLogic') {
        const node = locateNode(draft, op.targetId)?.node;
        if (!node) return `Node "${op.targetId}" not found`;
        ensureAiVariables(draft, [], op.actions ?? [], op.conditionalBehaviors ?? []);
        if (op.actions !== undefined) node.actions = op.actions;
        if (op.conditionalBehaviors !== undefined) node.conditionalBehaviors = op.conditionalBehaviors;
      }
    }
  });
}
