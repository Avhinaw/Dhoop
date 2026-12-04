import type { NodeStyle } from '@dhoop/schema';

/** Style handed to renderer entries: a node's style plus an optional selection outline. */
export type RenderStyle = NodeStyle & {
  outlineColor?: string;
  outlineWidth?: number;
  outlineStyle?: 'solid';
  outlineOffset?: number;
};

export const SELECTION_OUTLINE: RenderStyle = {
  outlineColor: '#2563eb',
  outlineWidth: 2,
  outlineStyle: 'solid',
  outlineOffset: -2,
};

export interface EditorOptions {
  selectedId: string | null;
}

/**
 * In editor mode every node is wrapped in a layout-neutral element whose DOM id
 * is prefixed, so the host app can map a click back to a node id.
 */
export const EDITOR_ID_PREFIX = 'dhoop-node:';

export const editorDomId = (nodeId: string): string => `${EDITOR_ID_PREFIX}${nodeId}`;

export function nodeIdFromDomId(domId: string): string | null {
  return domId.startsWith(EDITOR_ID_PREFIX) ? domId.slice(EDITOR_ID_PREFIX.length) : null;
}
