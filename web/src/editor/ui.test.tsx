// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locateNode } from '@dhoop/schema';
import { App } from '../App';
import { installPointerEvent, SAMPLE_LAYOUT, stubLayout } from '../test/dom';
import type { Rect } from './drag/geometry';
import { useApiRuntimeStore } from './apiRuntimeStore';
import { resetEditorStore, useEditorStore } from './store';
import { resetUiStore, useUiStore } from './uiStore';

installPointerEvent();

const state = () => useEditorStore.getState();
const node = (id: string) => locateNode(state().project, id)?.node;
const rootIds = (): string[] =>
  state().project.screens.find((screen) => screen.id === state().activeScreenId)?.root.children.map((c) => c.id) ?? [];

let restoreLayout: () => void;
let restoreLayerTargets: (() => void) | undefined;
beforeEach(() => {
  resetEditorStore();
  resetUiStore();
  restoreLayout = stubLayout(SAMPLE_LAYOUT);
  render(<App />);
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  restoreLayerTargets?.();
  restoreLayerTargets = undefined;
  restoreLayout();
});

const at = (x: number, y: number) => ({ clientX: x, clientY: y, button: 0 });
const press = (el: Element, x: number, y: number) => fireEvent.pointerDown(el, at(x, y));
const moveTo = (x: number, y: number) => fireEvent.pointerMove(window, at(x, y));
const release = (x: number, y: number) => fireEvent.pointerUp(window, at(x, y));
/** A plain click on a canvas element. */
const clickNode = (el: Element, x: number, y: number) => {
  press(el, x, y);
  release(x, y);
};
const stubLayerTargets = (tree: HTMLElement, rects: Record<string, Rect>) => {
  const rows = [...tree.querySelectorAll<HTMLElement>('[data-layer-id]')];
  const previousRects = rows.map((row) => [row, Object.getOwnPropertyDescriptor(row, 'getBoundingClientRect')] as const);
  for (const row of rows) {
    const rect = rects[row.dataset.layerId ?? ''];
    if (!rect) continue;
    Object.defineProperty(row, 'getBoundingClientRect', {
      configurable: true,
      value: () =>
        ({
          ...rect,
          left: rect.x,
          top: rect.y,
          right: rect.x + rect.width,
          bottom: rect.y + rect.height,
          toJSON: () => rect,
        }) as DOMRect,
    });
  }
  const previousElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: (x: number, y: number) =>
      rows.find((row) => {
        const r = rects[row.dataset.layerId ?? ''];
        return r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
      }) ?? null,
  });
  return () => {
    for (const [row, descriptor] of previousRects) {
      if (descriptor) Object.defineProperty(row, 'getBoundingClientRect', descriptor);
      else Reflect.deleteProperty(row, 'getBoundingClientRect');
    }
    if (previousElementFromPoint) Object.defineProperty(document, 'elementFromPoint', previousElementFromPoint);
    else Reflect.deleteProperty(document, 'elementFromPoint');
  };
};
// Scoped to the canvas: the property panel's text box can hold the same words.
const nodeEl = (text: string) => within(document.querySelector('.canvas-surface') as HTMLElement).getByText(text);
const advanced = () => fireEvent.click(screen.getByRole('radio', { name: 'Advanced' }));

describe('modes', () => {
  it('starts in Regular with only the essentials', () => {
    expect(screen.getByRole('radio', { name: 'Regular' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('tab', { name: 'Layers' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Code' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add Text' })).toBeTruthy();
  });

  it('switches between device types, phone presets, and custom screen dimensions', () => {
    const viewport = screen.getByTestId('screen-viewport') as HTMLElement;
    fireEvent.click(screen.getByRole('button', { name: /Viewport/ }));
    const preset = screen.getByLabelText('Device preset') as HTMLSelectElement;
    expect(viewport.style.width).toBe('375px');
    expect(viewport.style.height).toBe('812px');

    fireEvent.change(preset, { target: { value: 'iphone-se' } });
    expect(viewport.style.height).toBe('667px');
    fireEvent.change(preset, { target: { value: 'pixel-8' } });
    expect(viewport.style.width).toBe('412px');

    fireEvent.click(screen.getByRole('radio', { name: 'Tablet' }));
    expect(preset.value).toBe('ipad-mini');
    expect(viewport.style.width).toBe('768px');
    expect(viewport.style.height).toBe('1024px');

    const width = screen.getByLabelText('Screen width');
    fireEvent.change(width, { target: { value: '900' } });
    fireEvent.blur(width);
    expect(preset.value).toBe('custom');
    expect(viewport.style.width).toBe('900px');
  });

  it('offers the supported React Native elements in the visual palette', () => {
    expect(screen.getByText(/StyleSheet styles are edited/)).toBeTruthy();
    for (const label of [
      'Add Image',
      'Add ScrollView',
      'Add Pressable',
      'Add Switch',
      'Add FlatList',
      'Add SectionList',
      'Add Alert',
      'Add ActivityIndicator',
      'Add Modal',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    for (const name of [
      'Header',
      'Footer',
      'Top navigation',
      'Bottom tab navigation',
      'Drawer navigation',
      'Search header',
    ]) {
      expect(screen.getByRole('button', { name: `Add ${name} block` })).toBeTruthy();
    }
  });

  it('edits FlatList items as multiline data', () => {
    act(() => {
      expect(state().addComponent('FlatList')).toEqual({ ok: true });
    });
    const items = screen.getByLabelText('Items (one per line)') as HTMLTextAreaElement;
    fireEvent.change(items, { target: { value: 'Alpha\nBeta' } });
    const selected = state().selectedNodeId;
    expect(selected).not.toBeNull();
    expect(locateNode(state().project, selected ?? '')?.node.props.items).toBe('Alpha\nBeta');
  });

  it('edits responsive dimensions and button appearance in Regular mode', () => {
    act(() => {
      expect(state().addComponent('Button')).toEqual({ ok: true });
    });
    const selectedId = state().selectedNodeId;
    expect(selectedId).not.toBeNull();

    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '100%' } });
    fireEvent.change(screen.getByLabelText('Height'), { target: { value: '48' } });
    fireEvent.change(screen.getByLabelText('Background'), { target: { value: '#2563eb' } });

    expect(node(selectedId ?? '')?.style).toMatchObject({
      width: '100%',
      height: 48,
      backgroundColor: '#2563eb',
    });
  });

  it('reveals layers, code, JSON and all properties in Advanced', () => {
    advanced();
    expect(screen.getByRole('tab', { name: 'Layers' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));
    expect(screen.getByText(/export default function App/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    expect(screen.getByText(/"schemaVersion"/)).toBeTruthy();
  });

  it('returns to the simple layout when switching back', () => {
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Regular' }));
    expect(screen.queryByRole('tab', { name: 'Layers' })).toBeNull();
  });
});

describe('app theme', () => {
  it('switches the editor and project theme together', () => {
    const app = document.querySelector('[data-editor-theme]') as HTMLElement;
    expect(app.dataset.editorTheme).toBe('light');
    fireEvent.click(screen.getByRole('radio', { name: 'Dark theme' }));
    expect(state().project.theme).toBe('dark');
    expect(app.dataset.editorTheme).toBe('dark');
    expect(document.querySelector('.canvas-bg')?.parentElement?.dataset.editorTheme).toBe('dark');
    expect(screen.getByTestId('screen-viewport').className).toContain('bg-white');
    expect(node('title')?.style.color).toBe('#111111');
    fireEvent.click(screen.getByRole('radio', { name: 'Light theme' }));
    expect(state().project.theme).toBe('light');
    expect(app.dataset.editorTheme).toBe('light');
  });
});

describe('API data binding', () => {
  it('configures a component visibility condition against an API response path', () => {
    useApiRuntimeStore.getState().reset();
    act(() => {
      expect(
        state().addApiRequest({
          id: 'profile-request',
          name: 'Profile',
          method: 'GET',
          url: 'https://api.example.test/profile',
          headers: {},
          screenId: 'screen-home',
          trigger: 'manual',
        }),
      ).toEqual({ ok: true });
    });
    advanced();
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    fireEvent.change(screen.getByLabelText('Visibility API request'), { target: { value: 'profile-request' } });
    fireEvent.change(screen.getByLabelText('Visibility API path'), { target: { value: '$.user.active' } });
    fireEvent.change(screen.getByLabelText('Visibility condition'), { target: { value: 'equals' } });
    fireEvent.change(screen.getByLabelText('Visibility comparison value'), { target: { value: 'true' } });

    expect(node('title')?.visibilityCondition).toEqual({
      requestId: 'profile-request',
      path: '$.user.active',
      operator: 'equals',
      value: 'true',
    });
    const canvas = document.querySelector('.canvas-surface') as HTMLElement;
    expect(within(canvas).queryByText('Welcome to Dhoop')).toBeNull();
    act(() => useApiRuntimeStore.getState().setResponse('profile-request', { user: { active: true } }));
    expect(within(canvas).getByText('Welcome to Dhoop')).toBeTruthy();
    act(() => useApiRuntimeStore.getState().setResponse('profile-request', { user: { active: false } }));
    expect(within(canvas).queryByText('Welcome to Dhoop')).toBeNull();
  });

  it('tests a request and binds a response field to a canvas text node', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => '{"title":"Hello from the API"}',
      })),
    );
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add API request' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save request' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => expect(screen.getByText('$.title')).toBeTruthy());
    const source = screen.getByText('$.title').closest('[draggable="true"]');
    const target = document.getElementById('dhoop-node:title');
    if (!source || !target) throw new Error('Expected API response and canvas target');

    const transferData: Record<string, string> = {};
    const transferTypes: string[] = [];
    const dataTransfer = {
      types: transferTypes,
      setData(type: string, value: string) {
        transferData[type] = value;
        if (!transferTypes.includes(type)) transferTypes.push(type);
      },
      getData(type: string) {
        return transferData[type] ?? '';
      },
    } as unknown as DataTransfer;
    fireEvent.dragStart(source, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });

    expect(state().project.screens[0]?.root.children[0]?.bindings).toEqual({
      text: { requestId: expect.any(String), path: '$.title' },
    });
    expect(nodeEl('Hello from the API')).toBeTruthy();
  });
});

describe('screens and navigation', () => {
  it('manages screens from the inspector, edits their trees independently, and switches between them', () => {
    const homeId = state().activeScreenId;
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Screens' }));
    expect(screen.queryByRole('tab', { name: 'Home' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add screen' }));
    const secondScreen = state().project.screens.find((item) => item.id === state().activeScreenId);
    expect(secondScreen?.root.children).toHaveLength(0);

    const screenName = screen.getByRole('textbox', { name: 'Rename Screen 2' });
    fireEvent.change(screenName, { target: { value: 'Settings' } });
    fireEvent.blur(screenName);
    expect(state().project.screens.find((item) => item.id === secondScreen?.id)?.name).toBe('Settings');

    press(screen.getByRole('button', { name: 'Add Text' }), 50, 50);
    release(50, 50);
    expect(state().project.screens.find((item) => item.id === secondScreen?.id)?.root.children).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Select screen Home' }));
    expect(state().activeScreenId).toBe(homeId);
    expect(rootIds()).toEqual(['title', 'subtitle', 'cta']);

    fireEvent.click(screen.getByRole('button', { name: 'Select screen Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Settings screen' }));
    expect(state().project.screens).toHaveLength(1);
    expect(state().activeScreenId).toBe(homeId);
  });

  it('lets buttons and pressables navigate to another screen', () => {
    act(() => {
      expect(state().addScreen().ok).toBe(true);
    });
    const destination = state().activeScreenId;
    act(() => state().setActiveScreen('screen-home'));

    act(() => {
      state().selectNode('cta');
      expect(state().updateProps('cta', { navigateTo: destination })).toEqual({ ok: true });
    });
    expect((screen.getByLabelText('Navigate to') as HTMLSelectElement).value).toBe(destination);

    act(() => {
      expect(state().addNode('root', 'Pressable', 3).ok).toBe(true);
    });
    fireEvent.change(screen.getByLabelText('Navigate to'), { target: { value: destination } });
    const pressableId = state().selectedNodeId;
    expect(locateNode(state().project, pressableId ?? '')?.node.props.navigateTo).toBe(destination);
  });
});

describe('selecting', () => {
  it('selects a node by pressing it on the canvas and shows simple controls', () => {
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    expect(state().selectedNodeId).toBe('title');
    expect((screen.getByLabelText('Content') as HTMLTextAreaElement).value).toBe('Welcome to Dhoop');
    expect(screen.getByTestId('selection-box')).toBeTruthy();
  });

  it('clears the selection when the backdrop is pressed', () => {
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    fireEvent.pointerDown(document.querySelector('.canvas-bg') as Element, at(5, 5));
    expect(state().selectedNodeId).toBeNull();
    expect(screen.getByText('Nothing selected')).toBeTruthy();
  });

  it('selects from the Layers tab in Advanced', () => {
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
    fireEvent.click(within(screen.getByRole('tree')).getByRole('button', { name: 'Select Text subtitle' }));
    expect(state().selectedNodeId).toBe('subtitle');
  });
});

describe('Layers drag and drop', () => {
  const openLayers = () => {
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
    return screen.getByRole('tree', { name: 'Layers' });
  };

  it('reorders layers by dragging a row', () => {
    const tree = openLayers();
    restoreLayerTargets = stubLayerTargets(tree, {
      root: { x: 0, y: 0, width: 220, height: 24 },
      title: { x: 0, y: 24, width: 220, height: 24 },
      subtitle: { x: 0, y: 48, width: 220, height: 24 },
      cta: { x: 0, y: 72, width: 220, height: 24 },
    });

    press(within(tree).getByRole('button', { name: 'Select Text title' }), 20, 36);
    moveTo(100, 66);
    expect(screen.getByTestId('layer-drop-indicator').getAttribute('data-kind')).toBe('line');
    expect(screen.queryByTestId('drop-indicator')).toBeNull();
    release(100, 66);
    expect(rootIds()).toEqual(['subtitle', 'title', 'cta']);
  });

  it('nests a dragged layer inside a container', () => {
    act(() => {
      expect(state().addNode('root', 'View', 3).ok).toBe(true);
    });
    const containerId = state().selectedNodeId;
    expect(containerId).not.toBeNull();
    const tree = openLayers();
    restoreLayerTargets = stubLayerTargets(tree, {
      root: { x: 0, y: 0, width: 220, height: 24 },
      title: { x: 0, y: 24, width: 220, height: 24 },
      subtitle: { x: 0, y: 48, width: 220, height: 24 },
      cta: { x: 0, y: 72, width: 220, height: 24 },
      [containerId ?? '']: { x: 0, y: 96, width: 220, height: 24 },
    });

    press(within(tree).getByRole('button', { name: 'Select Text title' }), 20, 36);
    moveTo(100, 108);
    expect(screen.getByTestId('layer-drop-indicator').getAttribute('data-kind')).toBe('inside');
    release(100, 108);
    expect(locateNode(state().project, 'title')?.parent?.id).toBe(containerId);
  });
});

describe('simple design controls', () => {
  beforeEach(() => clickNode(nodeEl('Welcome to Dhoop'), 100, 310));

  it('edits text content live', () => {
    fireEvent.change(screen.getByLabelText('Content'), { target: { value: 'Hello' } });
    expect(node('title')?.props).toEqual({ text: 'Hello' });
    expect(nodeEl('Hello')).toBeTruthy();
  });

  it('changes size, weight, color and alignment', () => {
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '40' } });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Weight' })).getByRole('radio', { name: 'Regular' }));
    fireEvent.click(screen.getByRole('button', { name: 'Color #dc2626' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Text right' }));
    expect(node('title')?.style).toMatchObject({
      fontSize: 40,
      fontWeight: 'normal',
      color: '#dc2626',
      textAlign: 'right',
    });
  });

  it('changes font family (preset and custom) and typography options', () => {
    fireEvent.change(screen.getByLabelText('Font'), { target: { value: 'Inter' } });
    expect(node('title')?.style.fontFamily).toBe('Inter');

    fireEvent.change(screen.getByLabelText('Font'), { target: { value: '__custom__' } });
    fireEvent.change(screen.getByLabelText('Font custom'), { target: { value: 'Poppins' } });
    expect(node('title')?.style.fontFamily).toBe('Poppins');

    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Style' })).getByRole('radio', { name: 'Italic' }));
    fireEvent.change(screen.getByLabelText('Line height slider'), { target: { value: '28' } });
    fireEvent.change(screen.getByLabelText('Letter spacing slider'), { target: { value: '1.5' } });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Decoration' })).getByRole('radio', { name: 'underline' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Transform' })).getByRole('radio', { name: 'uppercase' }));

    expect(node('title')?.style).toMatchObject({
      fontFamily: 'Poppins',
      fontStyle: 'italic',
      lineHeight: 28,
      letterSpacing: 1.5,
      textDecorationLine: 'underline',
      textTransform: 'uppercase',
    });
  });

  it('clears a color with the none swatch', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Color none' }));
    expect(node('title')?.style).not.toHaveProperty('color');
  });

  it('opens the custom color selector and applies theme accent or hex color', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Color custom' }));
    expect(screen.getByRole('dialog', { name: 'Color color selector' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Color theme #8b5cf6' }));
    expect(node('title')?.style.color).toBe('#8b5cf6');
    fireEvent.change(screen.getByLabelText('Color hex'), { target: { value: '#12ab34' } });
    expect(node('title')?.style.color).toBe('#12ab34');
  });

  it('saves a custom app palette color and reuses it across components', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Color custom' }));
    fireEvent.change(screen.getByLabelText('Color hex'), { target: { value: '#ff55aa' } });
    fireEvent.change(screen.getByLabelText('Color palette name'), { target: { value: 'brand-pink' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Color to app palette' }));
    expect(state().project.designTokens?.colors['brand-pink']).toBe('#ff55aa');

    // Switch to another node and apply the saved palette color inline.
    clickNode(nodeEl('Get started'), 100, 400);
    expect(state().selectedNodeId).toBe('cta');
    fireEvent.click(screen.getByRole('button', { name: 'Color app palette brand-pink' }));
    expect(node('cta')?.props.color).toBe('#ff55aa');
  });

  it('shows container controls for the screen', () => {
    clickNode(document.getElementById('dhoop-node:root')?.firstElementChild as Element, 5, 5);
    expect(state().selectedNodeId).toBe('root');
    fireEvent.click(screen.getByRole('radio', { name: 'Row' }));
    fireEvent.change(screen.getByLabelText('Gap'), { target: { value: '30' } });
    expect(node('root')?.style).toMatchObject({ flexDirection: 'row', gap: 30 });
  });

  it('shows an error instead of saving an empty button label', () => {
    clickNode(nodeEl('Get started'), 100, 400);
    expect(state().selectedNodeId).toBe('cta');
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(node('cta')?.props).toHaveProperty('title', 'Get started');
  });
});

describe('drag and drop', () => {
  it('drags an element from the library onto the canvas', () => {
    press(screen.getByRole('button', { name: 'Add Text' }), 50, 50);
    moveTo(100, 415); // lower half of the button → after it
    expect(screen.getByTestId('drag-ghost').textContent).toBe('Text');
    expect(screen.getByTestId('drop-indicator').getAttribute('data-kind')).toBe('line');
    release(100, 415);
    expect(rootIds()).toHaveLength(4);
    expect(rootIds()[3]).toMatch(/^text-/);
    expect(screen.queryByTestId('drop-indicator')).toBeNull();
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
  });

  it('adds a library element inside a container on the canvas', () => {
    let containerId: string | null = null;
    act(() => {
      expect(state().addNode('root', 'View', 3).ok).toBe(true);
      containerId = state().selectedNodeId;
    });
    expect(containerId).not.toBeNull();
    restoreLayout();
    restoreLayout = stubLayout({
      ...SAMPLE_LAYOUT,
      [containerId ?? '']: { x: 24, y: 440, width: 327, height: 100 },
    });

    press(screen.getByRole('button', { name: 'Add Switch' }), 50, 50);
    moveTo(100, 490);
    expect(screen.getByTestId('drop-indicator').getAttribute('data-kind')).toBe('inside');
    release(100, 490);

    const switchId = state().selectedNodeId;
    expect(locateNode(state().project, switchId ?? '')?.node.type).toBe('Switch');
    expect(locateNode(state().project, switchId ?? '')?.parent?.id).toBe(containerId);
  });

  it('drops a block at the pointer', () => {
    press(screen.getByRole('button', { name: 'Add Hero block' }), 50, 50);
    moveTo(100, 340); // upper half of subtitle? subtitle is 350–370, so this is below title's centre
    release(100, 340);
    expect(rootIds()).toHaveLength(4);
    const added = state().project.screens[0]?.root.children.find((c) => c.id !== 'title' && c.id !== 'subtitle' && c.id !== 'cta');
    expect(added?.children).toHaveLength(3);
  });

  it('adds next to the selection when an element is only clicked', () => {
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    const lib = screen.getByRole('button', { name: 'Add Button' });
    press(lib, 50, 50);
    release(50, 50);
    expect(rootIds()[1]).toMatch(/^button-/);
  });

  it('drops nothing when released off the canvas', () => {
    press(screen.getByRole('button', { name: 'Add Text' }), 50, 50);
    moveTo(900, 900);
    expect(screen.queryByTestId('drop-indicator')).toBeNull();
    release(900, 900);
    expect(rootIds()).toHaveLength(3);
  });

  it('cancels a drag with Escape', () => {
    press(screen.getByRole('button', { name: 'Add Text' }), 50, 50);
    moveTo(100, 415);
    fireEvent.keyDown(window, { key: 'Escape' });
    release(100, 415);
    expect(rootIds()).toHaveLength(3);
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
  });

  it('rearranges by dragging a node on the canvas', () => {
    press(nodeEl('Built from a JSON tree.'), 100, 360);
    moveTo(100, 361); // below the 4px threshold: still a click
    moveTo(100, 415); // lower half of the button
    release(100, 415);
    expect(rootIds()).toEqual(['title', 'cta', 'subtitle']);
    expect(state().selectedNodeId).toBe('subtitle');
  });

  it('treats a small movement as a click, not a drag', () => {
    press(nodeEl('Built from a JSON tree.'), 100, 360);
    moveTo(101, 361);
    release(101, 361);
    expect(rootIds()).toEqual(['title', 'subtitle', 'cta']);
  });

  it('does not allow dragging the screen root', () => {
    clickNode(document.getElementById('dhoop-node:root')?.firstElementChild as Element, 5, 5);
    press(document.getElementById('dhoop-node:root')?.firstElementChild as Element, 5, 5);
    moveTo(100, 415);
    expect(screen.queryByTestId('drag-ghost')).toBeNull();
    release(100, 415);
    expect(rootIds()).toHaveLength(3);
  });

  it('undoes a drop in one step', () => {
    press(screen.getByRole('button', { name: 'Add Text' }), 50, 50);
    moveTo(100, 415);
    release(100, 415);
    state().undo();
    expect(rootIds()).toHaveLength(3);
  });
});

describe('selection toolbar', () => {
  beforeEach(() => clickNode(nodeEl('Built from a JSON tree.'), 100, 360));

  it('moves, duplicates, wraps and deletes', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    expect(rootIds()).toEqual(['title', 'cta', 'subtitle']);
    fireEvent.click(screen.getByRole('button', { name: 'Move up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(rootIds()).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Wrap in container' }));
    expect(state().project.screens[0]?.root.children.some((c) => c.type === 'View')).toBe(true);
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(rootIds()).not.toContain('title');
  });

  it('only offers free positioning in Advanced', () => {
    expect(screen.queryByRole('button', { name: 'Free position' })).toBeNull();
    advanced();
    expect(screen.getByRole('button', { name: 'Free position' })).toBeTruthy();
  });

  it('shows no destructive actions for the screen root', () => {
    clickNode(document.getElementById('dhoop-node:root')?.firstElementChild as Element, 5, 5);
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Duplicate' })).toBeNull();
  });
});

describe('free-form positioning (Advanced)', () => {
  beforeEach(() => {
    advanced();
    clickNode(nodeEl('Built from a JSON tree.'), 100, 360);
    fireEvent.click(screen.getByRole('button', { name: 'Free position' }));
  });

  it('pins the node where it is', () => {
    expect(node('subtitle')?.style).toMatchObject({ position: 'absolute', left: 24, top: 350, width: 327, height: 20 });
  });

  it('moves it by dragging, as a single undo step', () => {
    press(nodeEl('Built from a JSON tree.'), 100, 360);
    moveTo(110, 370);
    moveTo(130, 400);
    release(130, 400);
    expect(node('subtitle')?.style).toMatchObject({ left: 54, top: 390 });
    state().undo();
    expect(node('subtitle')?.style).toMatchObject({ position: 'absolute', left: 24, top: 350 });
  });

  it('resizes from a handle', () => {
    const handle = document.querySelector('[data-handle="se"]') as Element;
    press(handle, 351, 370);
    moveTo(371, 380);
    release(371, 380);
    expect(node('subtitle')?.style).toMatchObject({ width: 347, height: 30, left: 24, top: 350 });
  });

  it('can go back to normal layout', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Back to flow' }));
    expect(node('subtitle')?.style).not.toHaveProperty('position');
    expect(node('subtitle')?.style).not.toHaveProperty('left');
  });

  it('exports the absolute styles in the generated code', () => {
    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));
    expect(screen.getByRole('tab', { name: 'App.tsx' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'package.json' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export ZIP' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save to Cloud' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Build APK' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'src/screens/HomeScreen.tsx' }));
    expect(screen.getByText(/position: 'absolute'/)).toBeTruthy();
  });
});

describe('inline text editing', () => {
  beforeEach(() => {
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    fireEvent.doubleClick(nodeEl('Welcome to Dhoop'));
  });

  it('saves on Enter', () => {
    const box = screen.getByLabelText('Edit text');
    fireEvent.change(box, { target: { value: 'Typed here' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(node('title')?.props).toEqual({ text: 'Typed here' });
    expect(screen.queryByLabelText('Edit text')).toBeNull();
  });

  it('cancels on Escape', () => {
    const box = screen.getByLabelText('Edit text');
    fireEvent.change(box, { target: { value: 'nope' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(node('title')?.props).toEqual({ text: 'Welcome to Dhoop' });
    expect(useUiStore.getState().editingId).toBeNull();
  });

  it('saves when focus leaves', () => {
    const box = screen.getByLabelText('Edit text');
    fireEvent.change(box, { target: { value: 'blurred' } });
    fireEvent.blur(box);
    expect(node('title')?.props).toEqual({ text: 'blurred' });
  });
});

describe('inline editing of a button label', () => {
  it('keeps the editor open when the label is invalid', () => {
    clickNode(nodeEl('Get started'), 100, 400);
    fireEvent.doubleClick(nodeEl('Get started'));
    const box = screen.getByLabelText('Edit text');
    fireEvent.change(box, { target: { value: '' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.getByLabelText('Edit text')).toBeTruthy();
    expect(node('cta')?.props).toHaveProperty('title', 'Get started');
  });
});

describe('keyboard shortcuts', () => {
  it('deletes the selection and undoes it', () => {
    clickNode(nodeEl('Built from a JSON tree.'), 100, 360);
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(rootIds()).toEqual(['title', 'cta']);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(rootIds()).toEqual(['title', 'subtitle', 'cta']);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(rootIds()).toEqual(['title', 'cta']);
  });

  it('duplicates with Ctrl+D and clears with Escape', () => {
    clickNode(nodeEl('Built from a JSON tree.'), 100, 360);
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true });
    expect(rootIds()).toHaveLength(4);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(state().selectedNodeId).toBeNull();
  });

  it('ignores shortcuts while typing in a field', () => {
    clickNode(nodeEl('Welcome to Dhoop'), 100, 310);
    const field = screen.getByLabelText('Content');
    fireEvent.keyDown(field, { key: 'Delete' });
    expect(rootIds()).toHaveLength(3);
  });

  it('wires the undo and redo buttons', () => {
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
    clickNode(nodeEl('Built from a JSON tree.'), 100, 360);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(rootIds()).toHaveLength(3);
    expect((screen.getByRole('button', { name: 'Redo' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('Code tab file tabs', () => {
  it('wraps and truncates generated file tabs cleanly without overflowing', () => {
    advanced();
    fireEvent.click(screen.getByRole('tab', { name: 'Code' }));

    const fileList = screen.getByRole('tablist', { name: 'Generated project files' });
    expect(fileList.className).toContain('flex-wrap');
    expect(fileList.className).toContain('glass-file-tabs');

    const tabs = within(fileList).getAllByRole('tab');
    expect(tabs.length).toBeGreaterThan(1);
    for (const tab of tabs) {
      expect(tab.className).toContain('glass-file-tab');
      expect(tab.className).toContain('max-w-full');
      expect(tab.className).toContain('overflow-hidden');
      expect(tab.getAttribute('title')).toBeTruthy();
      const label = tab.querySelector('span');
      expect(label?.className).toContain('truncate');
    }

    const packageTab = within(fileList).getByRole('tab', { name: 'package.json' });
    fireEvent.click(packageTab);
    expect(packageTab.getAttribute('aria-selected')).toBe('true');
  });
});

describe('UI/UX interaction safeguards', () => {
  it('ignores edit delete shortcuts while in Play preview mode', () => {
    clickNode(nodeEl('Built from a JSON tree.'), 100, 360);
    expect(state().selectedNodeId).toBe('subtitle');

    fireEvent.click(screen.getByRole('radio', { name: 'Interactive Play preview' }));
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(rootIds()).toEqual(['title', 'subtitle', 'cta']);
  });

  it('lists other screens including Screen 1 in Properties -> Logic navigation dropdown', () => {
    advanced();
    act(() => {
      const res = state().addScreen();
      expect(res.ok).toBe(true);
      state().addComponent('Button');
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Properties' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Logic' }));

    const navSelect = screen.getByLabelText('Action navigate to') as HTMLSelectElement;
    const options = [...navSelect.options].map((o) => o.textContent);
    expect(options).toContain('Home');
  });
});
