import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiFlowService } from './ai-flow.service';

function makeConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: <T>(key: string) => values[key] as T,
  } as ConfigService;
}

describe('AiFlowService', () => {
  it('throws ServiceUnavailableException when GEMINI_API_KEY is missing', async () => {
    const service = new AiFlowService(makeConfig({ AI_MODEL: 'gemini-2.5-flash' }));
    await expect(service.generateFlow({ prompt: 'Navigate to Home on tap' })).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('validates generated flow blocks and wires and assigns fresh IDs', async () => {
    const service = new AiFlowService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Navigate to Home when login button is tapped',
        flow: {
          blocks: [
            { id: 'b1', kind: 'tap', x: 100, y: 100, a: 'btn-login', b: '' },
            { id: 'b2', kind: 'go', x: 380, y: 100, a: 'screen-home', b: '' },
          ],
          wires: [{ from: 'b1', port: 0, to: 'b2' }],
        },
      }),
    });

    (service as unknown as { client: { models: { generateContent: jest.Mock } } }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const result = await service.generateFlow({
      prompt: 'When login button is tapped, go to Home',
    });

    expect(result.summary).toBe('Navigate to Home when login button is tapped');
    expect(result.model).toBe('gemini-2.5-flash');
    expect(result.flow.blocks).toHaveLength(2);
    expect(result.flow.blocks[0].id).toMatch(/^b_/);
    expect(result.flow.blocks[0].id).not.toBe('b1');
    expect(result.flow.wires).toEqual([
      {
        from: result.flow.blocks[0].id,
        port: 0,
        to: result.flow.blocks[1].id,
      },
    ]);
  });

  it('retries once when the model returns an invalid block kind or out-of-range port', async () => {
    const service = new AiFlowService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest
      .fn()
      .mockResolvedValueOnce({
        text: JSON.stringify({
          summary: 'Broken flow',
          flow: {
            blocks: [{ id: 'b1', kind: 'nonExistentKind', x: 96, y: 96, a: '', b: '' }],
            wires: [],
          },
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          summary: 'Fixed flow',
          flow: {
            blocks: [
              { id: 'b1', kind: 'tap', x: 96, y: 96, a: 'btn-1', b: '' },
              { id: 'b2', kind: 'toast', x: 384, y: 96, a: 'Hello', b: '' },
            ],
            wires: [{ from: 'b1', port: 0, to: 'b2' }],
          },
        }),
      });

    (service as unknown as { client: { models: { generateContent: jest.Mock } } }).client = {
      models: { generateContent: mockGenerateContent },
    };

    const result = await service.generateFlow({ prompt: 'Show toast on tap' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(result.summary).toBe('Fixed flow');
    expect(result.flow.blocks[1].kind).toBe('toast');
  });

  it('throws BadGatewayException if both attempts fail validation', async () => {
    const service = new AiFlowService(
      makeConfig({ GEMINI_API_KEY: 'test-key', AI_MODEL: 'gemini-2.5-flash' }),
    );

    const mockGenerateContent = jest.fn().mockResolvedValue({
      text: JSON.stringify({
        summary: 'Bad wire',
        flow: {
          blocks: [{ id: 'b1', kind: 'tap', x: 96, y: 96, a: 'btn-1', b: '' }],
          wires: [{ from: 'b1', port: 2, to: 'b1' }],
        },
      }),
    });

    (service as unknown as { client: { models: { generateContent: jest.Mock } } }).client = {
      models: { generateContent: mockGenerateContent },
    };

    await expect(service.generateFlow({ prompt: 'Invalid' })).rejects.toThrow(BadGatewayException);
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });
});
