import { create } from 'zustand';
import { locateNode, parseProject, sampleProject, type Project } from '@dhoop/schema';
import * as ops from './operations';

export type ActionResult = { ok: true } | { ok: false; error: string };

interface EditorState {
  project: Project;
  selectedNodeId: string | null;

  selectNode: (id: string | null) => void;
  addNode: (parentId: string, type: string) => ActionResult;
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

    addNode: (parentId, type) => {
      const id = newId(type);
      return commit(ops.addNode(get().project, parentId, type, id), () => ({ selectedNodeId: id }));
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
