import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import type { RagService } from './rag.service';

function makeConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: <T>(key: string) => values[key] as T,
  } as ConfigService;
}

describe('AiService', () => {
  it('reports disabled when GEMINI_API_KEY is missing', async () => {
    const service = new AiService(makeConfig({ AI_MODEL: 'gemini-2.5-flash' }));
    expect(service.getStatus()).toEqual({ enabled: false, model: 'gemini-2.5-flash' });

    await expect(service.generate({ prompt: 'Create a button' })).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('reports enabled when GEMINI_API_KEY is set', () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );
    expect(service.getStatus()).toEqual({ enabled: true, model: 'gemini-2.5-flash' });
  });

  it('validates generated node trees against @dhoop/schema and assigns fresh IDs', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Created a primary sign-in button',
        node: {
          id: 'btn-1',
          type: 'View',
          props: {},
          style: { padding: 16, gap: 12 },
          children: [
            {
              id: 'title-1',
              type: 'Text',
              props: { text: 'Welcome' },
              style: { fontSize: 20 },
              children: [],
            },
            {
              id: 'submit-1',
              type: 'Button',
              props: { title: 'Sign In' },
              style: { borderRadius: 8 },
              children: [],
            },
          ],
        },
      }),
    });

    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({ prompt: 'Create a welcome card with a sign in button' });
    expect(res.mode).toBe('generate');
    expect(res.summary).toBe('Created a primary sign-in button');
    expect(res.model).toBe('gemini-2.5-flash');
    expect(res.node).toBeDefined();
    expect(String(res.node?.id)).toMatch(/^ai_view_/);
    const children = res.node?.children as { id: string; type: string }[];
    expect(children).toHaveLength(2);
    expect(children[0].id).toMatch(/^ai_text_/);
    expect(children[1].id).toMatch(/^ai_button_/);
  });

  it('retries once when the first response fails schema validation', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest
      .fn()
      .mockResolvedValueOnce({
        text: JSON.stringify({
          summary: 'Invalid component',
          node: {
            id: 'bad-1',
            type: 'NonExistentWidget',
            props: {},
            style: {},
            children: [],
          },
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          summary: 'Fixed to Text component',
          node: {
            id: 'ok-1',
            type: 'Text',
            props: { text: 'Hello' },
            style: {},
            children: [],
          },
        }),
      });

    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({ prompt: 'Create hello text' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(res.node?.type).toBe('Text');
  });

  it('throws BadGatewayException if both attempts fail validation', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: '{not valid json',
    });

    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    await expect(service.generate({ prompt: 'Create hello text' })).rejects.toThrow(
      BadGatewayException,
    );
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it('validates edit mode operations', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Rounded the button and updated its label',
        operations: [
          { type: 'updateProps', targetId: 'btn-1', patch: { title: 'Continue' } },
          { type: 'updateStyle', targetId: 'btn-1', patch: { borderRadius: 12 } },
        ],
      }),
    });

    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({
      mode: 'edit',
      prompt: 'Make the button say Continue and round its corners',
      selectedNode: { id: 'btn-1', type: 'Button', props: { title: 'Submit' }, style: {}, children: [] },
    });

    expect(res.mode).toBe('edit');
    expect(res.operations).toHaveLength(2);
    expect(res.operations?.[0]).toEqual({
      type: 'updateProps',
      targetId: 'btn-1',
      patch: { title: 'Continue' },
    });
  });

  it('includes screenIds in prompt context and forbids named colors in system instruction', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Added profile nav button',
        node: {
          id: 'nav-btn',
          type: 'Button',
          props: { title: 'Go to Profile', navigateTo: 'ig-profile' },
          style: {},
          children: [],
        },
      }),
    });

    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    await service.generate({
      prompt: 'Add a button to open Profile',
      screenName: 'Feed',
      screenIds: ['ig-feed', 'ig-profile'],
    });

    const callArg = mockGenerateContent.mock.calls[0]?.[0] as {
      contents: Array<{ parts: Array<{ text: string }> }>;
      config: { systemInstruction: string };
    };
    expect(callArg.config.systemInstruction).toContain('do not use named colors');
    const lastUserMessage = callArg.contents[callArg.contents.length - 1]?.parts[0]?.text ?? '';
    expect(lastUserMessage).toContain('Existing screen IDs (for navigateTo): ["ig-feed","ig-profile"]');
  });

  it('injects retrieved RAG patterns into the user prompt in generate mode', async () => {
    const mockRag = {
      retrieve: jest.fn().mockResolvedValue([
        {
          id: 'login-form',
          title: 'Login Card',
          description: 'Authentication login card',
          score: 0.92,
          example: { id: 'login-card', type: 'Card', props: {}, style: {}, children: [] },
        },
      ]),
    } as unknown as RagService;

    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
      mockRag,
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Created login card',
        node: { id: 'c1', type: 'Card', props: {}, style: {}, children: [] },
      }),
    });
    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    await service.generate({ prompt: 'Create a login card' });

    expect(mockRag.retrieve).toHaveBeenCalledWith('Create a login card', 'generate', 2);
    const callArg = mockGenerateContent.mock.calls[0]?.[0] as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    const lastUserMessage = callArg.contents[callArg.contents.length - 1]?.parts[0]?.text ?? '';
    expect(lastUserMessage).toContain('Reference UI patterns');
    expect(lastUserMessage).toContain('Login Card');
  });

  it('continues normal AI generation if RagService throws', async () => {
    const mockRag = {
      retrieve: jest.fn().mockRejectedValue(new Error('Embedding service unavailable')),
    } as unknown as RagService;

    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
      mockRag,
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Created text',
        node: { id: 't1', type: 'Text', props: { text: 'Ok' }, style: {}, children: [] },
      }),
    });
    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({ prompt: 'Create hello text' });
    expect(res.node?.type).toBe('Text');
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('validates moveNode, replaceNode, indexed addNode, and includes screenRoot/selectedNodeId in prompt', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Removed items, moved button, and replaced text',
        operations: [
          { type: 'removeNode', targetId: 'old-1' },
          { type: 'removeNode', targetId: 'old-2' },
          { type: 'moveNode', targetId: 'btn-1', newParentId: 'root-1', index: 0 },
          {
            type: 'addNode',
            targetId: 'root-1',
            index: 1,
            node: { id: 'new-1', type: 'Text', props: { text: 'Added' }, style: {}, children: [] },
          },
          {
            type: 'replaceNode',
            targetId: 'text-1',
            node: { id: 'rep-1', type: 'Button', props: { title: 'Replaced' }, style: {}, children: [] },
          },
        ],
      }),
    });
    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({
      mode: 'edit',
      prompt: 'Remove old-1 and old-2, move btn-1 to top, add text, replace text-1',
      selectedNodeId: 'btn-1',
      screenRoot: { id: 'root-1', type: 'View', props: {}, style: {}, children: [] },
    });

    expect(res.operations).toHaveLength(5);
    expect(res.operations?.[2]).toEqual({
      type: 'moveNode',
      targetId: 'btn-1',
      newParentId: 'root-1',
      index: 0,
    });
    expect(res.operations?.[3]?.index).toBe(1);
    expect(res.operations?.[4]?.type).toBe('replaceNode');

    const callArg = mockGenerateContent.mock.calls[0]?.[0] as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    const lastUserMessage = callArg.contents[callArg.contents.length - 1]?.parts[0]?.text ?? '';
    expect(lastUserMessage).toContain('Currently selected node ID ("this"): btn-1');
    expect(lastUserMessage).toContain('Active screen tree (full screen JSON):');
  });

  it('validates updateLogic operations and passes variables/apiRequests in prompt', async () => {
    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Added increment and navigation logic to button',
        operations: [
          {
            type: 'updateLogic',
            targetId: 'btn-1',
            actions: [
              { type: 'incrementVariable', trigger: 'onPress', variableId: 'var_count', value: 1 },
              { type: 'showMessage', trigger: 'onPress', message: 'Updated!' },
            ],
            conditionalBehaviors: [
              {
                condition: { variableId: 'var_count', operator: 'greaterThan', value: '5' },
                actions: [{ type: 'navigate', trigger: 'onPress', screenId: 'screen-2' }],
              },
            ],
          },
        ],
      }),
    });
    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const res = await service.generate({
      mode: 'edit',
      prompt: 'Wire btn-1 to increment count and navigate when count > 5',
      variables: [{ id: 'var_count', name: 'count', scope: 'app', valueType: 'number', initialValue: 0 }],
      apiRequests: [{ id: 'req_1', name: 'FetchProfile', method: 'GET', screenId: 'screen-1' }],
    });

    expect(res.operations).toHaveLength(1);
    const op = res.operations?.[0];
    expect(op?.type).toBe('updateLogic');
    expect(op?.actions).toHaveLength(2);
    expect(op?.actions?.[0]?.id).toMatch(/^ai_act_/);
    expect(op?.conditionalBehaviors).toHaveLength(1);
    expect(op?.conditionalBehaviors?.[0]?.id).toMatch(/^ai_beh_/);

    const callArg = mockGenerateContent.mock.calls[0]?.[0] as {
      contents: Array<{ parts: Array<{ text: string }> }>;
      config: { systemInstruction: string };
    };
    expect(callArg.config.systemInstruction).toContain('LOGIC & INTERACTIVITY');
    const lastUserMessage = callArg.contents[callArg.contents.length - 1]?.parts[0]?.text ?? '';
    expect(lastUserMessage).toContain('Project variables:');
    expect(lastUserMessage).toContain('Project API requests:');
  });

  it('passes appContext to RagService and includes it in the user prompt', async () => {
    const mockRag = {
      retrieve: jest.fn().mockResolvedValue([]),
    } as unknown as RagService;

    const service = new AiService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
      mockRag,
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Created themed card',
        node: { id: 'c1', type: 'Card', props: {}, style: {}, children: [] },
      }),
    });
    (service as unknown as { client: unknown }).client = {
      models: { generateContent: mockGenerateContent },
    };

    await service.generate({
      prompt: 'Build a card',
      appContext: 'Fitness tracker app, dark slate theme with orange accents',
    });

    expect(mockRag.retrieve).toHaveBeenCalledWith(
      'Build a card',
      'generate',
      2,
      'Fitness tracker app, dark slate theme with orange accents',
    );
    const callArg = mockGenerateContent.mock.calls[0]?.[0] as {
      contents: Array<{ parts: Array<{ text: string }> }>;
    };
    const lastUserMessage = callArg.contents[callArg.contents.length - 1]?.parts[0]?.text ?? '';
    expect(lastUserMessage).toContain('App context (always follow these app details, theme & guidelines):');
    expect(lastUserMessage).toContain('Fitness tracker app, dark slate theme with orange accents');
  });
});
