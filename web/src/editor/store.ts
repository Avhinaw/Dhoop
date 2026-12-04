import { create } from 'zustand';
import { getComponent, locateNode, parseProject, sampleProject, type Project } from '@dhoop/schema';
import * as ops from './operations';

export type ActionResult = { ok: true } | { ok: false; error: string };

interface EditorState {
  project: Project;
  selectedNodeId: string | null;

  selectNode: (id: string | null) => void;
  addNode: (parentId: string, type: string, index?: number) => ActionResult;
  /** Adds into the selected container, after the selected leaf, or into the first screen's root. */
  addComponent: (type: string) => ActionResult;
  updateProps: (nodeId: string, patch: Record<string, unknown>) => ActionResult;
  updateStyle: (nodeId: string, patch: Record<string, unknown>) => ActionResult;
  deleteNode: (nodeId: string) => ActionResult;
  moveNode: (nodeId: string, newParentId: string, index?: number) => ActionResult;
}

const newId = (type: string): string => `${type.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;

export const useEditorStore = create<EditorState>()((set, get) => {
  /** Applies an edit result; on success runs `after` against the new project. */
  const commit = (result: ops.EditResult, after?: (project: Project) => Partial<EditorState>): ActionResult => {
    if (!result.ok) return result;
    set({ project: result.project, ...after?.(result.project) });
    return { ok: true };
  };

  return {
    // Parsing gives the store its own copy, so the shared sample is never mutated.
    project: parseProject(sampleProject),
    selectedNodeId: null,

    selectNode: (id) => {
      if (id === null || locateNode(get().project, id)) set({ selectedNodeId: id });
    },

    addNode: (parentId, type, index) => {
      const id = newId(type);
      return commit(ops.addNode(get().project, parentId, type, id, index), () => ({ selectedNodeId: id }));
    },

    addComponent: (type) => {
      const { project, selectedNodeId, addNode } = get();
      const selected = selectedNodeId === null ? undefined : locateNode(project, selectedNodeId);
      if (selected) {
        if (getComponent(selected.node.type)?.acceptsChildren) return addNode(selected.node.id, type);
        if (selected.parent) return addNode(selected.parent.id, type, selected.index + 1);
      }
      const root = project.screens[0]?.root;
      return root ? addNode(root.id, type) : { ok: false, error: 'The project has no screens' };
    },

    updateProps: (nodeId, patch) => commit(ops.updateProps(get().project, nodeId, patch)),

    updateStyle: (nodeId, patch) => commit(ops.updateStyle(get().project, nodeId, patch)),

    deleteNode: (nodeId) =>
      commit(ops.deleteNode(get().project, nodeId), (project) => {
        // Clear the selection if the deleted node (or its parent chain) took it with it.
        const selected = get().selectedNodeId;
        return selected !== null && !locateNode(project, selected) ? { selectedNodeId: null } : {};
      }),

    moveNode: (nodeId, newParentId, index) =>
      commit(ops.moveNode(get().project, nodeId, newParentId, index)),
  };
});
