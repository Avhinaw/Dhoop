// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { locateNode } from '@dhoop/schema';
import { AiModal } from './AiModal';
import { generateAiUi, getAiStatus } from './aiApi';
import { saveSession, type AuthTokens } from './cloudApi';
import { resetEditorStore, useEditorStore } from './store';

const session: AuthTokens = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  expiresIn: 900,
  user: { id: 'user-1', email: 'ada@example.com', name: 'Ada', createdAt: '', updatedAt: '' },
};

beforeEach(() => {
  localStorage.clear();
  resetEditorStore();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('aiApi', () => {
  it('calls GET /ai/status and POST /ai/generate with auth header', async () => {
    saveSession(session);
    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ enabled: true, model: 'gemini-2.5-flash' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            mode: 'generate',
            summary: 'Created a greeting text',
            model: 'gemini-2.5-flash',
            node: { id: 'ai-text-1', type: 'Text', props: { text: 'Hello AI' }, style: {}, children: [] },
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getAiStatus()).resolves.toEqual({ enabled: true, model: 'gemini-2.5-flash' });
    const res = await generateAiUi({ prompt: 'Add a greeting text', mode: 'generate' });
    expect(res.summary).toBe('Created a greeting text');
    expect(fetchMock.mock.calls[0]?.[0]).toContain('/ai/status');
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/ai/generate');
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe('Bearer test-access-token');
  });
});

describe('AiModal', () => {
  it('prompts unauthenticated users to sign in', () => {
    const onOpenCloud = vi.fn();
    render(<AiModal onClose={() => {}} onOpenCloud={onOpenCloud} />);

    expect(screen.getByText(/Sign in to your cloud account/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(onOpenCloud).toHaveBeenCalledTimes(1);
  });

  it('generates and inserts a component tree onto the active screen', async () => {
    saveSession(session);
    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ enabled: true, model: 'gemini-2.5-flash' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            mode: 'generate',
            summary: 'Added a welcome card',
            model: 'gemini-2.5-flash',
            node: {
              id: 'ai-card-1',
              type: 'View',
              props: {},
              style: { padding: 16 },
              children: [
                { id: 'ai-title-1', type: 'Text', props: { text: 'Welcome!' }, style: {}, children: [] },
              ],
            },
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(<AiModal onClose={() => {}} onOpenCloud={() => {}} />);

    await waitFor(() => expect(screen.getByText('gemini-2.5-flash')).toBeTruthy());

    const input = screen.getByPlaceholderText(/Describe the UI to generate/i);
    fireEvent.change(input, { target: { value: 'Add a welcome card' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    await waitFor(() => expect(screen.getByText('Added a welcome card')).toBeTruthy());
    expect(screen.getByText('Applied to canvas')).toBeTruthy();

    const project = useEditorStore.getState().project;
    expect(locateNode(project, 'ai-card-1')).toBeTruthy();
    expect(locateNode(project, 'ai-title-1')?.node.props.text).toBe('Welcome!');

    const generateCall = fetchMock.mock.calls[1];
    const sentBody = JSON.parse(String(generateCall?.[1]?.body)) as { screenIds?: string[] };
    expect(sentBody.screenIds).toEqual(project.screens.map((s) => s.id));
  });

  it('applies edit operations to the selected node', async () => {
    saveSession(session);
    const root = useEditorStore.getState().project.screens[0]!.root;
    useEditorStore.getState().selectNode(root.id);

    const fetchMock = vi
      .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ enabled: true, model: 'gemini-2.5-flash' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            mode: 'edit',
            summary: 'Updated root background color',
            model: 'gemini-2.5-flash',
            operations: [
              { type: 'updateStyle', targetId: root.id, patch: { backgroundColor: '#111827' } },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(<AiModal onClose={() => {}} onOpenCloud={() => {}} />);

    await waitFor(() => expect(screen.getByText('gemini-2.5-flash')).toBeTruthy());

    const input = screen.getByPlaceholderText(/Describe the change to apply/i);
    fireEvent.change(input, { target: { value: 'Make background dark' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    await waitFor(() => expect(screen.getByText('Updated root background color')).toBeTruthy());
    const updatedRoot = locateNode(useEditorStore.getState().project, root.id)?.node;
    expect(updatedRoot?.style.backgroundColor).toBe('#111827');
  });
});
