// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sampleProject } from '@dhoop/schema';
import { App } from '../App';
import { useEditorStore } from './store';
import { resetUiStore } from './uiStore';

beforeEach(() => {
  resetUiStore();
  useEditorStore.getState().replaceProject({
    ...sampleProject,
    screens: [
      {
        id: 'home',
        name: 'Home',
        root: {
          id: 'root-home',
          type: 'View',
          props: {},
          style: { flex: 1 },
          children: [
            {
              id: 'go-btn',
              type: 'Button',
              props: { title: 'Go Next', navigateTo: 'details' },
              style: {},
              children: [],
            },
            {
              id: 'empty-img',
              type: 'Image',
              props: {},
              style: { width: 100, height: 100 },
              children: [],
            },
          ],
        },
      },
      {
        id: 'details',
        name: 'Details',
        root: {
          id: 'root-details',
          type: 'View',
          props: {},
          style: { flex: 1 },
          children: [
            {
              id: 'detail-text',
              type: 'Text',
              props: { text: 'Details Page' },
              style: {},
              children: [],
            },
          ],
        },
      },
    ],
  });
});

afterEach(cleanup);

describe('Interactive Play Mode & Live Diagnostics', () => {
  it('switches to Play mode, navigates between screens, logs activity, and supports Back', () => {
    render(<App />);

    expect(screen.getByLabelText('Library')).toBeTruthy();

    // In Edit mode, clicking a button must not navigate
    fireEvent.click(screen.getByText('Go Next'));
    expect(useEditorStore.getState().activeScreenId).toBe('home');

    fireEvent.click(screen.getByRole('radio', { name: 'Interactive Play preview' }));

    expect(screen.queryByLabelText('Library')).toBeNull();
    expect(screen.getByText('Interactive Play')).toBeTruthy();
    expect(screen.getByLabelText('Play activity log')).toBeTruthy();

    fireEvent.click(screen.getByText('Go Next'));

    expect(useEditorStore.getState().activeScreenId).toBe('details');
    expect(screen.getByText('Details Page')).toBeTruthy();
    expect(screen.getByText('Navigated to "Details"')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(useEditorStore.getState().activeScreenId).toBe('home');

    fireEvent.click(screen.getByRole('button', { name: 'Back to Edit' }));
    expect(screen.getByLabelText('Library')).toBeTruthy();
  });

  it('opens the Diagnostics drawer and jumps to the flagged node on click', () => {
    render(<App />);

    fireEvent.click(screen.getByTitle('Toggle live project diagnostics'));
    expect(screen.getByLabelText('Project diagnostics')).toBeTruthy();

    const imgIssue = screen.getByText('Image has no URL or API data binding.');
    fireEvent.click(imgIssue);

    expect(useEditorStore.getState().activeScreenId).toBe('home');
    expect(useEditorStore.getState().selectedNodeId).toBe('empty-img');
  });

  it('zooms out, zooms in, resets, and fits the phone screen', () => {
    render(<App />);

    expect(screen.getByRole('button', { name: 'Reset zoom' }).textContent).toBe('100%');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(screen.getByRole('button', { name: 'Reset zoom' }).textContent).toBe('90%');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByRole('button', { name: 'Reset zoom' }).textContent).toBe('100%');
    fireEvent.click(screen.getByRole('button', { name: 'Fit phone to screen' }));
  });

  it('saves a page or group as a reusable component and inserts it into another screen', () => {
    render(<App />);

    useEditorStore.getState().saveAsSymbol('root-home', 'Home Template');
    expect(useEditorStore.getState().project.components).toHaveLength(1);

    useEditorStore.getState().setActiveScreen('details');
    const symId = useEditorStore.getState().project.components![0]!.id;
    const res = useEditorStore.getState().insertSymbol(symId);
    expect(res.ok).toBe(true);

    const detailsScreen = useEditorStore.getState().project.screens.find((s) => s.id === 'details')!;
    expect(detailsScreen.root.children.length).toBeGreaterThan(1);

    useEditorStore.getState().deleteSymbol(symId);
    expect(useEditorStore.getState().project.components).toHaveLength(0);
  });

  it('hides a Modal with visible=false in Play mode and shows it on setVisibility action', () => {
    useEditorStore.getState().replaceProject({
      schemaVersion: 1,
      name: 'Modal Test',
      screens: [
        {
          id: 'home',
          name: 'Home',
          root: {
            id: 'root',
            type: 'View',
            props: {},
            style: { flex: 1 },
            children: [
              {
                id: 'open-modal-btn',
                type: 'Button',
                props: { title: 'Open Modal' },
                style: {},
                children: [],
                actions: [
                  { id: 'act-show', type: 'setVisibility', trigger: 'onPress', targetNodeId: 'my-modal', visible: true },
                ],
              },
              {
                id: 'my-modal',
                type: 'Modal',
                props: { title: 'Confirm Action', visible: false },
                style: {},
                children: [],
              },
            ],
          },
        },
      ],
    });

    render(<App />);
    // Visible in Edit mode for editing
    expect(screen.getByText('Confirm Action')).toBeTruthy();

    // Hidden in Play mode until triggered
    fireEvent.click(screen.getByRole('radio', { name: 'Interactive Play preview' }));
    expect(screen.queryByText('Confirm Action')).toBeNull();

    // Tapping Open Modal shows the Modal
    fireEvent.click(screen.getByText('Open Modal'));
    expect(screen.getByText('Confirm Action')).toBeTruthy();
  });
});
