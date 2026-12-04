import { beforeEach, describe, expect, it } from 'vitest';
import { locateNode, parseProject, sampleProject } from '@dhoop/schema';
import { useEditorStore } from './store';

const state = () => useEditorStore.getState();
const rootChildIds = (): string[] =>
  state().project.screens[0]?.root.children.map((c) => c.id) ?? [];

beforeEach(() => {
  useEditorStore.setState({ project: parseProject(sampleProject), selectedNodeId: null });
});

describe('initial state', () => {
  it('starts from the sample without sharing or mutating it', () => {
    expect(state().project).toEqual(sampleProject);
    expect(state().project).not.toBe(sampleProject);
  });
});

describe('addNode', () => {
  it('adds a default node under the parent and selects it', () => {
    const before = state().project;
    expect(state().addNode('root', 'Text')).toEqual({ ok: true });
    expect(rootChildIds()).toHaveLength(4);
    const newId = state().selectedNodeId;
    expect(newId).toMatch(/^text-/);
    expect(locateNode(state().project, newId ?? '')?.node.props).toEqual({ text: 'Text' });
    expect(state().project).not.toBe(before);
    expect(rootChildIds()).not.toEqual(before.screens[0]?.root.children.map((c) => c.id));
  });

  it('rejects adding to a component that takes no children', () => {
    const result = state().addNode('cta', 'Text');
    expect(result.ok).toBe(false);
    expect(rootChildIds()).toHaveLength(3);
  });

  it('rejects unknown types and missing parents', () => {
    expect(state().addNode('root', 'Marquee').ok).toBe(false);
    expect(state().addNode('ghost', 'Text').ok).toBe(false);
  });
});

describe('updateProps', () => {
  it('updates a prop', () => {
    expect(state().updateProps('title', { text: 'Hello' })).toEqual({ ok: true });
    expect(locateNode(state().project, 'title')?.node.props).toEqual({ text: 'Hello' });
  });

  it('removes a prop set to undefined', () => {
    state().updateProps('cta', { disabled: true });
    state().updateProps('cta', { disabled: undefined });
    expect(locateNode(state().project, 'cta')?.node.props).not.toHaveProperty('disabled');
  });

  it('rejects invalid values and leaves the project unchanged', () => {
    const before = state().project;
    expect(state().updateProps('cta', { title: '' }).ok).toBe(false);
    expect(state().updateProps('title', { bogus: 1 }).ok).toBe(false);
    expect(state().project).toBe(before);
  });
});

describe('updateStyle', () => {
  it('merges and removes style keys', () => {
    expect(state().updateStyle('title', { fontSize: 40 })).toEqual({ ok: true });
    expect(locateNode(state().project, 'title')?.node.style.fontSize).toBe(40);
    state().updateStyle('title', { fontSize: undefined });
    expect(locateNode(state().project, 'title')?.node.style).not.toHaveProperty('fontSize');
  });

  it('rejects invalid style values and unknown keys', () => {
    const before = state().project;
    expect(state().updateStyle('title', { backgroundColor: 'red' }).ok).toBe(false);
    expect(state().updateStyle('title', { position: 'absolute' }).ok).toBe(false);
    expect(state().project).toBe(before);
  });
});

describe('deleteNode', () => {
  it('deletes a node', () => {
    expect(state().deleteNode('subtitle')).toEqual({ ok: true });
    expect(rootChildIds()).toEqual(['title', 'cta']);
  });

  it('clears the selection when the selected node is deleted', () => {
    state().selectNode('subtitle');
    state().deleteNode('subtitle');
    expect(state().selectedNodeId).toBeNull();
  });

  it('keeps an unrelated selection', () => {
    state().selectNode('title');
    state().deleteNode('subtitle');
    expect(state().selectedNodeId).toBe('title');
  });

  it("refuses to delete a screen's root", () => {
    expect(state().deleteNode('root').ok).toBe(false);
  });
});

describe('moveNode', () => {
  it('reorders within the same parent', () => {
    expect(state().moveNode('cta', 'root', 0)).toEqual({ ok: true });
    expect(rootChildIds()).toEqual(['cta', 'title', 'subtitle']);
  });

  it('moves into another container', () => {
    state().addNode('root', 'View');
    const box = state().selectedNodeId ?? '';
    expect(state().moveNode('title', box)).toEqual({ ok: true });
    expect(locateNode(state().project, box)?.node.children.map((c) => c.id)).toEqual(['title']);
    expect(rootChildIds()).not.toContain('title');
  });

  it('refuses to move a node into itself or its descendants', () => {
    state().addNode('root', 'View');
    const box = state().selectedNodeId ?? '';
    state().addNode(box, 'View');
    const inner = state().selectedNodeId ?? '';
    expect(state().moveNode(box, box).ok).toBe(false);
    expect(state().moveNode(box, inner).ok).toBe(false);
  });

  it('refuses to move into a leaf component', () => {
    expect(state().moveNode('title', 'cta').ok).toBe(false);
    expect(rootChildIds()).toContain('title');
  });
});

describe('selectNode', () => {
  it('selects existing nodes, ignores unknown ids, and can clear', () => {
    state().selectNode('title');
    expect(state().selectedNodeId).toBe('title');
    state().selectNode('ghost');
    expect(state().selectedNodeId).toBe('title');
    state().selectNode(null);
    expect(state().selectedNodeId).toBeNull();
  });
});

describe('addComponent', () => {
  it('adds inside the selected container', () => {
    state().addNode('root', 'View');
    const box = state().selectedNodeId ?? '';
    expect(state().addComponent('Text')).toEqual({ ok: true });
    expect(locateNode(state().project, box)?.node.children).toHaveLength(1);
  });

  it('adds after a selected leaf, as its sibling', () => {
    state().selectNode('title');
    expect(state().addComponent('Button')).toEqual({ ok: true });
    expect(rootChildIds().slice(0, 1)).toEqual(['title']);
    expect(rootChildIds()[1]).toMatch(/^button-/);
    expect(rootChildIds()).toHaveLength(4);
  });

  it("adds to the first screen's root when nothing is selected", () => {
    expect(state().addComponent('Text')).toEqual({ ok: true });
    expect(rootChildIds()).toHaveLength(4);
    expect(rootChildIds()[3]).toMatch(/^text-/);
  });
});

describe('error messages', () => {
  it('are readable without a schema path', () => {
    const result = state().addNode('cta', 'Text');
    expect(result).toEqual({ ok: false, error: 'Button cannot have children' });
  });
});
