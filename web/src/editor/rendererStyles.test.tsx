// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { parseProject, type Node } from '@dhoop/schema';
import { NodeRenderer } from '@dhoop/renderer';

afterEach(cleanup);

function renderChild(child: Node, rootStyle: Node['style'] = { flex: 1 }): HTMLElement {
  const project = parseProject({
    schemaVersion: 1,
    name: 'Renderer styles',
    screens: [{
      id: 'home',
      name: 'Home',
      root: {
        id: 'root',
        type: 'View',
        props: {},
        style: rootStyle,
        children: [child],
      },
    }],
  });
  const { container } = render(<NodeRenderer node={project.screens[0]!.root} editor={{ selectedId: null }} />);
  const element = document.getElementById(`dhoop-node:${child.id}`)?.firstElementChild;
  if (!(element instanceof HTMLElement)) throw new Error(`Could not find rendered ${child.type}`);
  return element;
}

describe('renderer styles', () => {
  it('lets custom button dimensions and appearance override its defaults', () => {
    const button = renderChild({
      id: 'save-button',
      type: 'Button',
      props: { title: 'Save' },
      style: { width: 220, height: 48, padding: 4, borderRadius: 16, backgroundColor: '#2563eb' },
      children: [],
    });

    expect(button.style.width).toBe('220px');
    expect(button.style.height).toBe('48px');
    expect(button.style.padding).toBe('4px');
    expect(button.style.borderRadius).toBe('16px');
    expect(button.style.backgroundColor).toBe('rgb(37, 99, 235)');
  });

  it('applies ScrollView width and height to the viewport element', () => {
    const scrollView = renderChild({
      id: 'scroll',
      type: 'ScrollView',
      props: { showsIndicators: true },
      style: { width: 320, height: 180 },
      children: [],
    });

    expect(scrollView.style.width).toBe('320px');
    expect(scrollView.style.height).toBe('180px');
  });

  it('caps percentage widths to the parent but leaves pixel widths unrestricted', () => {
    const responsive = renderChild({
      id: 'responsive',
      type: 'View',
      props: {},
      style: { width: '100%' },
      children: [],
    });
    expect(responsive.style.maxWidth).toBe('100%');
    cleanup();

    const rowResponsive = renderChild(
      { id: 'row-responsive', type: 'View', props: {}, style: { width: '100%' }, children: [] },
      { flexDirection: 'row' },
    );
    expect(rowResponsive.style.maxWidth).toBe('100%');
    expect(rowResponsive.style.flexShrink).toBe('1');
    cleanup();

    const fixed = renderChild({
      id: 'fixed',
      type: 'View',
      props: {},
      style: { width: 500 },
      children: [],
    });
    expect(fixed.style.width).toBe('500px');
    expect(fixed.style.maxWidth).toBe('');
  });

  it('lets custom switch and alert styles override renderer defaults', () => {
    const switchElement = renderChild({
      id: 'toggle',
      type: 'Switch',
      props: { value: false, label: 'Enabled' },
      style: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
      children: [],
    });
    expect(switchElement.style.flexDirection).toBe('column');
    expect(switchElement.style.alignItems).toBe('flex-start');
    cleanup();

    const alert = renderChild({
      id: 'notice',
      type: 'Alert',
      props: { title: 'Saved', message: 'Changes saved', severity: 'success' },
      style: { backgroundColor: '#123456', borderRadius: 3 },
      children: [],
    });
    expect(alert.style.backgroundColor).toBe('rgb(18, 52, 86)');
    expect(alert.style.borderRadius).toBe('3px');
  });

  it('applies font family and typography styles to Text and Button labels', () => {
    const textEl = renderChild({
      id: 'styled-text',
      type: 'Text',
      props: { text: 'Hello' },
      style: {
        fontFamily: 'Georgia',
        fontStyle: 'italic',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
      },
      children: [],
    });
    expect(textEl.style.fontFamily).toBe('Georgia');
    expect(textEl.style.fontStyle).toBe('italic');
    expect(textEl.style.letterSpacing).toBe('1.5px');
    expect(textEl.style.textTransform).toBe('uppercase');
    cleanup();

    const buttonEl = renderChild({
      id: 'styled-btn',
      type: 'Button',
      props: { title: 'Continue' },
      style: { fontFamily: 'Inter', fontStyle: 'italic' },
      children: [],
    });
    const labelEl = buttonEl.firstElementChild as HTMLElement;
    expect(labelEl.style.fontFamily).toBe('Inter');
    expect(labelEl.style.fontStyle).toBe('italic');
  });
});
