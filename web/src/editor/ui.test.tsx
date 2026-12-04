// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { locateNode, parseProject, sampleProject } from '@dhoop/schema';
import { App } from '../App';
import { useEditorStore } from './store';

const state = () => useEditorStore.getState();
const treeItem = (id: string) => within(screen.getByRole('tree')).getByRole('button', { name: new RegExp(` ${id}$`) });

beforeEach(() => {
  useEditorStore.setState({ project: parseProject(sampleProject), selectedNodeId: null });
  render(<App />);
});
afterEach(cleanup);

describe('selection', () => {
  it('selects a node by clicking it in the preview', () => {
    fireEvent.click(screen.getByText('Welcome to Dhoop'));
    expect(state().selectedNodeId).toBe('title');
    expect(screen.getByLabelText('Text')).toHaveProperty('value', 'Welcome to Dhoop');
  });

  it('selects a node by clicking its row in the tree', () => {
    fireEvent.click(treeItem('subtitle'));
    expect(state().selectedNodeId).toBe('subtitle');
    expect(screen.getByRole('treeitem', { selected: true })).toBeTruthy();
  });

  it('clears the selection when clicking inside the preview but off any node', () => {
    fireEvent.click(treeItem('title'));
    expect(state().selectedNodeId).toBe('title');
    const offNode = document.getElementById('dhoop-node:root')?.parentElement;
    expect(offNode).toBeTruthy();
    if (offNode) fireEvent.click(offNode);
    expect(state().selectedNodeId).toBeNull();
  });

  it('shows a prompt when nothing is selected', () => {
    expect(screen.getByText(/Select a component/)).toBeTruthy();
  });
});

describe('property panel', () => {
  it('edits a prop and updates the preview', () => {
    fireEvent.click(screen.getByText('Welcome to Dhoop'));
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Hi there' } });
    expect(screen.getAllByText('Hi there').length).toBeGreaterThan(0);
    expect(locateNode(state().project, 'title')?.node.props).toEqual({ text: 'Hi there' });
  });

  it('edits a style value', () => {
    fireEvent.click(treeItem('title'));
    fireEvent.change(screen.getByLabelText('Font size'), { target: { value: '40' } });
    expect(locateNode(state().project, 'title')?.node.style.fontSize).toBe(40);
  });

  it('changes a select style value and clears it with (default)', () => {
    fireEvent.click(treeItem('root'));
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'row' } });
    expect(locateNode(state().project, 'root')?.node.style.flexDirection).toBe('row');
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: '' } });
    expect(locateNode(state().project, 'root')?.node.style).not.toHaveProperty('flexDirection');
  });

  it('shows an error for an invalid value and keeps the project unchanged', () => {
    fireEvent.click(treeItem('title'));
    const before = state().project;
    fireEvent.change(screen.getByLabelText('Text color'), { target: { value: 'red' } });
    expect(screen.getByRole('alert').textContent).toMatch(/color/i);
    expect(state().project).toBe(before);
  });

  it('rejects non-numeric input in a number field', () => {
    fireEvent.click(treeItem('title'));
    fireEvent.change(screen.getByLabelText('Font size'), { target: { value: 'abc' } });
    expect(screen.getByRole('alert').textContent).toBe('Enter a number');
  });

  it('rejects an empty button title', () => {
    fireEvent.click(treeItem('cta'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(locateNode(state().project, 'cta')?.node.props).toHaveProperty('title', 'Get started');
  });
});

describe('add and delete', () => {
  it('adds a component from the palette next to the selected leaf', () => {
    fireEvent.click(treeItem('title'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Button' }));
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);
    expect(state().selectedNodeId).toMatch(/^button-/);
  });

  it('adds into the selected container', () => {
    fireEvent.click(treeItem('root'));
    fireEvent.click(screen.getByRole('button', { name: 'Add View' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Text' }));
    const box = state().project.screens[0]?.root.children[3];
    expect(box?.type).toBe('View');
    expect(box?.children).toHaveLength(1);
  });

  it('deletes the selected node', () => {
    fireEvent.click(treeItem('subtitle'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('Built from a JSON tree.')).toBeNull();
    expect(state().selectedNodeId).toBeNull();
  });

  it("can't delete a screen's root", () => {
    fireEvent.click(treeItem('root'));
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveProperty('disabled', true);
  });
});
