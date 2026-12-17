import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locateNode, sampleProject } from '@dhoop/schema';
import { resetEditorStore, useEditorStore } from './store';

const state = () => useEditorStore.getState();
const rootChildIds = (): string[] =>
  state().project.screens[0]?.root.children.map((c) => c.id) ?? [];

beforeEach(() => {
  resetEditorStore();
});

describe('initial state', () => {
  it('starts from the sample without sharing or mutating it', () => {
    expect(state().project).toEqual(sampleProject);
    expect(state().project).not.toBe(sampleProject);
  });

  it('replaces a loaded project and resets selection and undo history', () => {
    state().updateProps('title', { text: 'Unsaved edit' });
    state().selectNode('title');
    const remoteProject = { ...sampleProject, name: 'Cloud project' };

    state().replaceProject(remoteProject);

    expect(state().project.name).toBe('Cloud project');
    expect(state().project.screens).toEqual(sampleProject.screens);
    expect(state().activeScreenId).toBe(sampleProject.screens[0]?.id);
    expect(state().selectedNodeId).toBeNull();
    expect(state().past).toEqual([]);
    expect(state().future).toEqual([]);
    expect(() => state().replaceProject({ schemaVersion: 999 })).toThrow();
    expect(state().project.name).toBe('Cloud project');
  });
});

describe('screens', () => {
  it('adds screens, switches the editing target, and keeps their trees separate', () => {
    const homeId = state().activeScreenId;
    expect(state().addScreen()).toEqual({ ok: true });
    const newScreen = state().project.screens.find((screen) => screen.id === state().activeScreenId);
    expect(newScreen?.name).toBe('Screen 2');
    expect(newScreen?.root.style.flex).toBe(1);

    expect(state().addNode(newScreen?.root.id ?? '', 'Text')).toEqual({ ok: true });
    expect(locateNode(state().project, newScreen?.root.id ?? '')?.node.children).toHaveLength(1);
    expect(locateNode(state().project, state().selectedNodeId ?? '')?.node.type).toBe('Text');

    state().setActiveScreen(homeId);
    expect(state().activeScreenId).toBe(homeId);
    expect(rootChildIds()).toEqual(['title', 'subtitle', 'cta']);
    expect(state().selectedNodeId).toBeNull();
  });

  it('renames screens and rejects empty or duplicate names', () => {
    expect(state().addScreen()).toEqual({ ok: true });
    const newScreenId = state().activeScreenId;

    expect(state().renameScreen(newScreenId, '  Settings  ')).toEqual({ ok: true });
    expect(state().project.screens.find((screen) => screen.id === newScreenId)?.name).toBe('Settings');

    const before = state().project;
    expect(state().renameScreen(newScreenId, '  ')).toEqual({ ok: false, error: 'Screen name cannot be empty' });
    expect(state().renameScreen(newScreenId, 'home')).toEqual({
      ok: false,
      error: 'A screen named "home" already exists',
    });
    expect(state().project).toBe(before);
  });

  it('deletes a screen, clears links to it, and prevents deleting the last screen', () => {
    state().addScreen();
    const removed = state().activeScreenId;
    state().setActiveScreen('screen-home');
    expect(state().updateProps('cta', { navigateTo: removed })).toEqual({ ok: true });
    expect(state().deleteScreen(removed)).toEqual({ ok: true });
    expect(state().project.screens.map((screen) => screen.id)).toEqual(['screen-home']);
    expect(locateNode(state().project, 'cta')?.node.props).not.toHaveProperty('navigateTo');
    expect(state().deleteScreen('screen-home')).toEqual({ ok: false, error: 'The last screen cannot be deleted' });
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

  it('rejects adding to a leaf component', () => {
    const result = state().addNode('title', 'Text');
    expect(result.ok).toBe(false);
    expect(rootChildIds()).toHaveLength(3);
  });

  it('allows nesting a Switch inside a Button', () => {
    expect(state().addNode('cta', 'Switch')).toEqual({ ok: true });
    expect(locateNode(state().project, 'cta')?.node.children[0]?.type).toBe('Switch');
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
    expect(state().updateStyle('title', { bogusStyleKey: 5 }).ok).toBe(false);
    expect(state().project).toBe(before);
  });
});

describe('updateAnimation', () => {
  it('sets, undoes, and redoes a node animation declaration', () => {
    const animation = {
      preset: 'fade' as const,
      trigger: 'onLoad' as const,
      duration: 500,
      delay: 0,
      repeat: 1,
      easing: 'easeInOut' as const,
    };
    expect(state().updateAnimation('title', animation)).toEqual({ ok: true });
    expect(locateNode(state().project, 'title')?.node.animation).toEqual(animation);
    state().undo();
    expect(locateNode(state().project, 'title')?.node.animation).toBeUndefined();
    state().redo();
    expect(locateNode(state().project, 'title')?.node.animation).toEqual(animation);
    expect(state().updateAnimation('title', null)).toEqual({ ok: true });
    expect(locateNode(state().project, 'title')?.node.animation).toBeUndefined();
  });
});

describe('updateLogic', () => {
  it('persists direct actions and conditional behaviors and undoes them', () => {
    const action = { id: 'message', type: 'showMessage' as const, trigger: 'onPress' as const, message: 'Done' };
    const behavior = {
      id: 'premium',
      condition: { requestId: 'profile', path: '$.premium', operator: 'exists' as const },
      actions: [action],
    };
    state().addApiRequest({ id: 'profile', name: 'Profile', method: 'GET', url: 'https://api.example.test/profile', headers: {}, screenId: 'screen-home', trigger: 'manual' });
    expect(state().updateLogic('cta', [action], [behavior])).toEqual({ ok: true });
    expect(locateNode(state().project, 'cta')?.node.actions).toEqual([action]);
    expect(locateNode(state().project, 'cta')?.node.conditionalBehaviors).toEqual([behavior]);
    state().undo();
    expect(locateNode(state().project, 'cta')?.node.actions).toBeUndefined();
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

  it('clears API press triggers when their button is deleted', () => {
    state().addApiRequest({
      id: 'press-request',
      name: 'Press request',
      method: 'GET',
      url: 'https://api.example.test',
      headers: {},
      screenId: 'screen-home',
      trigger: 'press',
      triggerNodeId: 'cta',
    });

    expect(state().deleteNode('cta')).toEqual({ ok: true });
    expect(state().project.apiRequests?.[0]).toMatchObject({ trigger: 'manual' });
    expect(state().project.apiRequests?.[0]).not.toHaveProperty('triggerNodeId');
  });

  it('clears visibility conditions when their API request is deleted', () => {
    state().addApiRequest({
      id: 'profile-request',
      name: 'Profile',
      method: 'GET',
      url: 'https://api.example.test/profile',
      headers: {},
      screenId: 'screen-home',
      trigger: 'manual',
    });
    expect(
      state().setVisibilityCondition('title', {
        requestId: 'profile-request',
        path: '$.active',
        operator: 'equals',
        value: 'true',
      }),
    ).toEqual({ ok: true });

    expect(state().deleteApiRequest('profile-request')).toEqual({ ok: true });
    expect(locateNode(state().project, 'title')?.node.visibilityCondition).toBeUndefined();
  });

  it('keeps API press triggers attached to a button moved to another screen', () => {
    state().addApiRequest({
      id: 'press-request',
      name: 'Press request',
      method: 'GET',
      url: 'https://api.example.test',
      headers: {},
      screenId: 'screen-home',
      trigger: 'press',
      triggerNodeId: 'cta',
    });
    state().addScreen();
    const destination = state().activeScreenId;
    const destinationRoot = state().project.screens.find((screen) => screen.id === destination)?.root.id;
    if (!destinationRoot) throw new Error('Expected the new screen root');

    expect(state().moveNode('cta', destinationRoot)).toEqual({ ok: true });
    expect(state().project.apiRequests?.[0]?.screenId).toBe(destination);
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
    expect(state().moveNode('cta', 'title').ok).toBe(false);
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
    const result = state().addNode('title', 'Text');
    expect(result).toEqual({ ok: false, error: 'Text cannot have children' });
  });
});


describe('duplicate, wrap and reorder', () => {
  it('duplicates a node right after the original and selects the copy', () => {
    expect(state().duplicateNode('subtitle')).toEqual({ ok: true });
    const ids = rootChildIds();
    expect(ids).toHaveLength(4);
    expect(ids.slice(0, 2)).toEqual(['title', 'subtitle']);
    expect(ids[2]).toMatch(/^text-/);
    expect(state().selectedNodeId).toBe(ids[2]);
    expect(locateNode(state().project, ids[2] ?? '')?.node.props).toEqual({ text: 'Built from a JSON tree.' });
  });

  it("refuses to duplicate or wrap a screen's root", () => {
    expect(state().duplicateNode('root').ok).toBe(false);
    expect(state().wrapNode('root').ok).toBe(false);
  });

  it('wraps a node in a new container in the same spot', () => {
    expect(state().wrapNode('subtitle')).toEqual({ ok: true });
    const wrapper = state().project.screens[0]?.root.children[1];
    expect(wrapper?.type).toBe('View');
    expect(wrapper?.children.map((c) => c.id)).toEqual(['subtitle']);
    expect(rootChildIds()).toHaveLength(3);
  });

  it('moves a node up and down, stopping at the ends', () => {
    state().moveNodeBy('title', 1);
    expect(rootChildIds()).toEqual(['subtitle', 'title', 'cta']);
    state().moveNodeBy('title', -1);
    state().moveNodeBy('title', -1);
    expect(rootChildIds()).toEqual(['title', 'subtitle', 'cta']);
    const before = state().project;
    state().moveNodeBy('cta', 1);
    expect(state().project).toBe(before);
  });
});

describe('blocks', () => {
  it('inserts a block and selects its root', () => {
    expect(state().insertBlock('hero')).toEqual({ ok: true });
    expect(rootChildIds()).toHaveLength(4);
    const id = state().selectedNodeId ?? '';
    expect(locateNode(state().project, id)?.node.children).toHaveLength(3);
  });

  it('inserts at a drop position', () => {
    state().insertBlock('card', { parentId: 'root', index: 0 });
    expect(rootChildIds()[0]).toBe(state().selectedNodeId);
  });

  it('rejects an unknown block', () => {
    expect(state().insertBlock('nope').ok).toBe(false);
  });
});

describe('undo / redo', () => {
  afterEach(() => vi.useRealTimers());

  it('undoes and redoes structural edits', () => {
    state().deleteNode('subtitle');
    state().addComponent('Text');
    expect(rootChildIds()).toHaveLength(3);
    state().undo();
    expect(rootChildIds()).toEqual(['title', 'cta']);
    state().undo();
    expect(rootChildIds()).toEqual(['title', 'subtitle', 'cta']);
    state().redo();
    expect(rootChildIds()).toEqual(['title', 'cta']);
  });

  it('drops the redo history after a new edit', () => {
    state().deleteNode('subtitle');
    state().undo();
    state().deleteNode('cta');
    expect(state().future).toHaveLength(0);
  });

  it('clears a selection that undo removes', () => {
    state().addComponent('Text');
    expect(state().selectedNodeId).not.toBeNull();
    state().undo();
    expect(state().selectedNodeId).toBeNull();
  });

  it('merges quick successive edits to one field into a single undo step', () => {
    vi.useFakeTimers();
    state().updateStyle('title', { fontSize: 30 });
    vi.advanceTimersByTime(200);
    state().updateStyle('title', { fontSize: 31 });
    vi.advanceTimersByTime(200);
    state().updateStyle('title', { fontSize: 32 });
    expect(state().past).toHaveLength(1);
    state().undo();
    expect(locateNode(state().project, 'title')?.node.style.fontSize).toBe(28);
  });

  it('starts a new undo step after a pause or for a different field', () => {
    vi.useFakeTimers();
    state().updateStyle('title', { fontSize: 30 });
    vi.advanceTimersByTime(2000);
    state().updateStyle('title', { fontSize: 31 });
    state().updateStyle('title', { color: '#000000' });
    expect(state().past).toHaveLength(3);
  });

  it('treats a gesture as one undo step however many edits it contains', () => {
    state().beginGesture();
    state().updateStyle('title', { left: 1, top: 1 });
    state().updateStyle('title', { left: 5, top: 9 });
    state().updateStyle('title', { left: 20, top: 30 });
    state().endGesture();
    expect(state().past).toHaveLength(1);
    state().undo();
    expect(locateNode(state().project, 'title')?.node.style).not.toHaveProperty('left');
  });

  it('adds no history for an empty gesture', () => {
    state().beginGesture();
    state().endGesture();
    expect(state().past).toHaveLength(0);
  });
});
