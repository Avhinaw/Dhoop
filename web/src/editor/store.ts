import { create } from 'zustand';
import {
  blocks,
  cloneNode,
  getComponent,
  locateNode,
  parseProject,
  sampleProject,
  type AppTheme,
  type ApiDataBinding,
  type ApiRequest,
  type ApiVisibilityCondition,
  type NodeAnimation,
  type ConditionalBehavior,
  type LogicAction,
  type Node,
  type Project,
} from '@dhoop/schema';
import type { AiPatchOperation } from './aiApi';
import * as ops from './operations';

export type ActionResult = { ok: true } | { ok: false; error: string };

const MAX_HISTORY = 100;
/** Edits to the same field within this window share one undo step (typing, slider drags). */
const COALESCE_MS = 1000;

export interface DropPlacement {
  parentId: string;
  index?: number;
}

interface EditorState {
  project: Project;
  replaceProject: (input: unknown) => void;
  activeScreenId: string;
  selectedNodeId: string | null;
  past: Project[];
  future: Project[];
  /** Set while a drag gesture is running: all edits until endGesture are one undo step. */
  gestureBase: Project | null;
  lastEdit: { key: string; time: number } | null;

  selectNode: (id: string | null) => void;
  setProjectName: (name: string) => ActionResult;
  setTheme: (theme: AppTheme) => ActionResult;
  setActiveScreen: (id: string) => void;
  addScreen: () => ActionResult;
  renameScreen: (id: string, name: string) => ActionResult;
  deleteScreen: (id: string) => ActionResult;
  addApiRequest: (request: ApiRequest) => ActionResult;
  updateApiRequest: (request: ApiRequest) => ActionResult;
  deleteApiRequest: (id: string) => ActionResult;
  bindApiData: (nodeId: string, property: string, binding: ApiDataBinding | null) => ActionResult;
  setVisibilityCondition: (nodeId: string, condition: ApiVisibilityCondition | null) => ActionResult;
  addNode: (parentId: string, type: string, index?: number) => ActionResult;
  /** Adds into the selected container, after the selected leaf, or into the first screen's root. */
  addComponent: (type: string) => ActionResult;
  insertBlock: (blockId: string, at?: DropPlacement) => ActionResult;
  insertAiNode: (node: Node, at?: DropPlacement) => ActionResult;
  applyAiOperations: (operations: AiPatchOperation[]) => ActionResult;
  duplicateNode: (nodeId: string) => ActionResult;
  wrapNode: (nodeId: string) => ActionResult;
  moveNodeBy: (nodeId: string, delta: -1 | 1) => ActionResult;
  updateProps: (nodeId: string, patch: Record<string, unknown>) => ActionResult;
  updateStyle: (nodeId: string, patch: Record<string, unknown>) => ActionResult;
  updateAnimation: (nodeId: string, animation: NodeAnimation | null) => ActionResult;
  updateLogic: (nodeId: string, actions: LogicAction[], conditionalBehaviors: ConditionalBehavior[]) => ActionResult;
  updateProjectFoundation: (patch: Partial<Pick<Project, 'metadata' | 'designTokens' | 'variables' | 'navigation' | 'assets' | 'customCode' | 'flow' | 'components' | 'connectors'>>) => ActionResult;
  saveAsSymbol: (nodeId: string, name?: string) => ActionResult;
  insertSymbol: (symbolId: string, at?: DropPlacement) => ActionResult;
  renameSymbol: (symbolId: string, name: string) => ActionResult;
  deleteSymbol: (symbolId: string) => ActionResult;
  updateResponsiveStyle: (nodeId: string, target: 'tablet' | 'ios' | 'android' | 'web', patch: Record<string, unknown>) => ActionResult;
  deleteNode: (nodeId: string) => ActionResult;
  moveNode: (nodeId: string, newParentId: string, index?: number) => ActionResult;

  undo: () => void;
  redo: () => void;
  beginGesture: () => void;
  endGesture: () => void;
}

const newId = (type: string): string => `${type.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;

const initialState = () => ({
  // Parsing gives the store its own copy, so the shared sample is never mutated.
  project: parseProject(sampleProject),
  activeScreenId: sampleProject.screens[0]?.id ?? '',
  selectedNodeId: null,
  past: [],
  future: [],
  gestureBase: null,
  lastEdit: null,
});

export const useEditorStore = create<EditorState>()((set, get) => {
  /** Applies an edit result; on success records history and runs `after`. */
  const commit = (
    result: ops.EditResult,
    opts: { coalesceKey?: string; after?: (project: Project) => Partial<EditorState> } = {},
  ): ActionResult => {
    if (!result.ok) return result;
    const { project: previous, past, gestureBase, lastEdit } = get();
    const now = Date.now();
    const coalesce =
      opts.coalesceKey !== undefined && lastEdit?.key === opts.coalesceKey && now - lastEdit.time < COALESCE_MS;
    const skipHistory = gestureBase !== null || coalesce;
    set({
      project: result.project,
      past: skipHistory ? past : [...past.slice(-(MAX_HISTORY - 1)), previous],
      future: [],
      lastEdit: opts.coalesceKey === undefined ? null : { key: opts.coalesceKey, time: now },
      ...opts.after?.(result.project),
    });
    return { ok: true };
  };

  /** Where a new thing goes when the user clicks instead of dropping it somewhere. */
  const defaultPlacement = (): DropPlacement | undefined => {
    const { project, selectedNodeId } = get();
    const selected = selectedNodeId === null ? undefined : locateNode(project, selectedNodeId);
    if (selected) {
      if (getComponent(selected.node.type)?.acceptsChildren) return { parentId: selected.node.id };
      if (selected.parent) return { parentId: selected.parent.id, index: selected.index + 1 };
    }
    const activeScreenId = get().activeScreenId;
    const root = (project.screens.find((screen) => screen.id === activeScreenId) ?? project.screens[0])?.root;
    return root ? { parentId: root.id } : undefined;
  };

  const keepSelection = (project: Project): string | null => {
    const id = get().selectedNodeId;
    return id !== null && locateNode(project, id) ? id : null;
  };

  const keepActiveScreen = (project: Project): string => {
    const activeId = get().activeScreenId;
    return project.screens.some((screen) => screen.id === activeId) ? activeId : project.screens[0]?.id ?? '';
  };

  const keyFor = (kind: string, nodeId: string, patch: Record<string, unknown>): string =>
    `${kind}:${nodeId}:${Object.keys(patch).sort().join(',')}`;

  return {
    ...initialState(),

    replaceProject: (input) => {
      const project = parseProject(input);
      set({
        project,
        activeScreenId: project.screens[0]?.id ?? '',
        selectedNodeId: null,
        past: [],
        future: [],
        gestureBase: null,
        lastEdit: null,
      });
    },

    selectNode: (id) => {
      if (id === null || locateNode(get().project, id)) set({ selectedNodeId: id });
    },

    setProjectName: (name) => {
      const trimmed = name.trim().slice(0, 100);
      if (!trimmed) return { ok: false, error: 'Project name cannot be empty' };
      if (get().project.name === trimmed) return { ok: true };
      return commit(
        { ok: true, project: { ...get().project, name: trimmed } },
        { coalesceKey: 'project:name' },
      );
    },

    setTheme: (theme) => {
      if ((get().project.theme ?? 'light') === theme) return { ok: true };
      return commit(ops.setTheme(get().project, theme));
    },

    setActiveScreen: (id) => {
      if (get().project.screens.some((screen) => screen.id === id)) {
        set({ activeScreenId: id, selectedNodeId: null });
      }
    },

    addScreen: () => {
      const { project } = get();
      let number = project.screens.length === 0 ? 1 : 2;
      while (project.screens.some((screen) => screen.name === `Screen ${number}`)) number += 1;
      const id = newId('screen');
      const result = ops.addScreen(project, id, newId('view'), `Screen ${number}`);
      return commit(result, { after: () => ({ activeScreenId: id, selectedNodeId: null }) });
    },

    renameScreen: (id, name) => commit(ops.renameScreen(get().project, id, name)),

    deleteScreen: (id) => {
      const result = ops.deleteScreen(get().project, id);
      return commit(result, {
        after: (project) => {
          const currentActive = get().activeScreenId;
          const currentSelection = get().selectedNodeId;
          return {
            ...(currentActive === id ? { activeScreenId: project.screens[0]?.id ?? '', selectedNodeId: null } : {}),
            ...(currentSelection !== null && !locateNode(project, currentSelection) ? { selectedNodeId: null } : {}),
          };
        },
      });
    },

    addApiRequest: (request) => commit(ops.addApiRequest(get().project, request)),

    updateApiRequest: (request) => commit(ops.updateApiRequest(get().project, request)),

    deleteApiRequest: (id) => commit(ops.deleteApiRequest(get().project, id)),

    bindApiData: (nodeId, property, binding) => commit(ops.bindApiData(get().project, nodeId, property, binding)),

    setVisibilityCondition: (nodeId, condition) =>
      commit(ops.setVisibilityCondition(get().project, nodeId, condition)),

    addNode: (parentId, type, index) => {
      const id = newId(type);
      return commit(ops.addNode(get().project, parentId, type, id, index), { after: () => ({ selectedNodeId: id }) });
    },

    addComponent: (type) => {
      const at = defaultPlacement();
      return at ? get().addNode(at.parentId, type, at.index) : { ok: false, error: 'The project has no screens' };
    },

    insertBlock: (blockId, at) => {
      const block = blocks.find((b) => b.id === blockId);
      if (!block) return { ok: false, error: `Unknown block "${blockId}"` };
      const target = at ?? defaultPlacement();
      if (!target) return { ok: false, error: 'The project has no screens' };
      const node = block.build(newId);
      return commit(ops.insertNode(get().project, target.parentId, node, target.index), {
        after: () => ({ selectedNodeId: node.id }),
      });
    },

    insertAiNode: (node, at) => {
      const target = at ?? defaultPlacement();
      if (!target) return { ok: false, error: 'The project has no screens' };
      return commit(ops.insertAiNode(get().project, target.parentId, node, target.index), {
        after: () => ({ selectedNodeId: node.id }),
      });
    },

    applyAiOperations: (operations) =>
      commit(ops.applyAiOperations(get().project, operations), {
        after: (project) => {
          const selected = get().selectedNodeId;
          return selected !== null && !locateNode(project, selected) ? { selectedNodeId: null } : {};
        },
      }),

    duplicateNode: (nodeId) => {
      const found = locateNode(get().project, nodeId);
      if (!found) return { ok: false, error: `Node "${nodeId}" not found` };
      if (!found.parent) return { ok: false, error: "A screen's root node can't be duplicated" };
      const copy = cloneNode(found.node, newId);
      return commit(ops.insertNode(get().project, found.parent.id, copy, found.index + 1), {
        after: () => ({ selectedNodeId: copy.id }),
      });
    },

    wrapNode: (nodeId) => commit(ops.wrapNode(get().project, nodeId, newId('View'))),

    moveNodeBy: (nodeId, delta) => {
      const found = locateNode(get().project, nodeId);
      if (!found?.parent) return { ok: false, error: "A screen's root node can't be moved" };
      const target = found.index + delta;
      if (target < 0 || target >= found.parent.children.length) return { ok: true };
      return commit(ops.moveNode(get().project, nodeId, found.parent.id, target));
    },

    updateProps: (nodeId, patch) =>
      commit(ops.updateProps(get().project, nodeId, patch), { coalesceKey: keyFor('props', nodeId, patch) }),

    updateStyle: (nodeId, patch) =>
      commit(ops.updateStyle(get().project, nodeId, patch), { coalesceKey: keyFor('style', nodeId, patch) }),

    updateProjectFoundation: (patch) =>
      commit({ ok: true, project: { ...get().project, ...patch } }),

    saveAsSymbol: (nodeId, name) => {
      const project = get().project;
      const found = locateNode(project, nodeId);
      if (!found) return { ok: false, error: `Node "${nodeId}" not found` };
      const ownerScreen = project.screens.find((s) => s.root.id === nodeId);
      const defaultName = ownerScreen
        ? `${ownerScreen.name} Page`
        : String(found.node.props.title ?? found.node.props.text ?? found.node.type);
      const symbolName = (name ?? defaultName).trim() || found.node.type;
      const clonedRoot = cloneNode(found.node, newId);
      // If saving a full screen root, keep its layout but drop flex:1 so it drops cleanly inside other screens.
      if (ownerScreen && clonedRoot.style.flex === 1) {
        const { flex: _flex, ...restStyle } = clonedRoot.style;
        clonedRoot.style = restStyle;
      }
      const symbol = {
        id: `sym_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        name: symbolName.slice(0, 100),
        root: clonedRoot,
      };
      return commit({ ok: true, project: { ...project, components: [...(project.components ?? []), symbol] } });
    },

    renameSymbol: (symbolId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return { ok: false, error: 'Component name cannot be empty' };
      const project = get().project;
      return commit({
        ok: true,
        project: {
          ...project,
          components: (project.components ?? []).map((c) =>
            c.id === symbolId ? { ...c, name: trimmed.slice(0, 100) } : c,
          ),
        },
      });
    },

    deleteSymbol: (symbolId) => {
      const project = get().project;
      return commit({
        ok: true,
        project: {
          ...project,
          components: (project.components ?? []).filter((c) => c.id !== symbolId),
        },
      });
    },

    insertSymbol: (symbolId, at) => {
      const project = get().project;
      const symbol = (project.components ?? []).find((c) => c.id === symbolId);
      if (!symbol) return { ok: false, error: `Symbol "${symbolId}" not found` };
      const target = at ?? defaultPlacement();
      if (!target) return { ok: false, error: 'The project has no screens' };
      const node = cloneNode(symbol.root, newId);
      return commit(ops.insertNode(project, target.parentId, node, target.index), {
        after: () => ({ selectedNodeId: node.id }),
      });
    },

    updateResponsiveStyle: (nodeId, target, patch) => {
      const project = get().project;
      const found = locateNode(project, nodeId);
      if (!found) return { ok: false, error: `Node "${nodeId}" not found` };
      const currentResp = found.node.responsiveStyles ?? {};
      const nextTarget = { ...(currentResp[target] ?? {}), ...patch };
      const cleaned = Object.fromEntries(Object.entries(nextTarget).filter(([, v]) => v !== undefined));
      const nextResp = { ...currentResp, [target]: cleaned };
      const mapTree = (n: typeof found.node): typeof found.node =>
        n.id === nodeId ? { ...n, responsiveStyles: nextResp } : { ...n, children: n.children.map(mapTree) };
      return commit({
        ok: true,
        project: {
          ...project,
          screens: project.screens.map((s) => ({ ...s, root: mapTree(s.root) })),
        },
      });
    },

    updateAnimation: (nodeId, animation) => commit(ops.updateAnimation(get().project, nodeId, animation)),

    updateLogic: (nodeId, actions, conditionalBehaviors) =>
      commit(ops.updateLogic(get().project, nodeId, actions, conditionalBehaviors)),

    deleteNode: (nodeId) =>
      commit(ops.deleteNode(get().project, nodeId), {
        // Clear the selection if the deleted node (or its parent chain) took it with it.
        after: (project) => {
          const selected = get().selectedNodeId;
          return selected !== null && !locateNode(project, selected) ? { selectedNodeId: null } : {};
        },
      }),

    moveNode: (nodeId, newParentId, index) => commit(ops.moveNode(get().project, nodeId, newParentId, index)),

    undo: () => {
      const { past, project, future } = get();
      const previous = past[past.length - 1];
      if (!previous) return;
      set({
        project: previous,
        past: past.slice(0, -1),
        future: [project, ...future],
        selectedNodeId: keepSelection(previous),
        activeScreenId: keepActiveScreen(previous),
        lastEdit: null,
      });
    },

    redo: () => {
      const { past, project, future } = get();
      const [next, ...rest] = future;
      if (!next) return;
      set({
        project: next,
        past: [...past, project],
        future: rest,
        selectedNodeId: keepSelection(next),
        activeScreenId: keepActiveScreen(next),
        lastEdit: null,
      });
    },

    beginGesture: () => set({ gestureBase: get().project, lastEdit: null }),

    endGesture: () => {
      const { gestureBase, project, past } = get();
      if (!gestureBase) return;
      set({
        gestureBase: null,
        past: gestureBase === project ? past : [...past.slice(-(MAX_HISTORY - 1)), gestureBase],
      });
    },
  };
});

/** Back to the sample project with empty history. Used by tests. */
export const resetEditorStore = (): void => useEditorStore.setState(initialState());
