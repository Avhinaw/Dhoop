import { ConfigService } from '@nestjs/config';
import { RagService } from './rag.service';

function makeConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: <T>(key: string) => values[key] as T,
  } as ConfigService;
}

describe('RagService', () => {
  it('retrieves relevant patterns using lexical fallback when no API key is set', async () => {
    const rag = new RagService(makeConfig({}));
    const results = await rag.retrieve('Build a login card with email and password', 'generate', 2);

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('login-form');
  });

  it('uses vector similarity when embedContent succeeds', async () => {
    const rag = new RagService(makeConfig({ GEMINI_API_KEY: 'test-key' }));
    const mockEmbedContent = jest.fn().mockImplementation(async ({ contents }: { contents: string }) => {
      if (contents.includes('E-Commerce Product Card') || contents.includes('shop')) {
        return { embeddings: [{ values: [1, 0, 0] }] };
      }
      return { embeddings: [{ values: [0, 1, 0] }] };
    });

    (rag as unknown as { client: unknown }).client = {
      models: { embedContent: mockEmbedContent },
    };

    const results = await rag.retrieve('Design a shop item', 'generate', 1);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('product-card');
  });

  it('falls back to lexical matching without throwing if embedContent fails', async () => {
    const rag = new RagService(makeConfig({ GEMINI_API_KEY: 'test-key' }));
    const mockEmbedContent = jest.fn().mockRejectedValue(new Error('429 quota exceeded'));

    (rag as unknown as { client: unknown }).client = {
      models: { embedContent: mockEmbedContent },
    };

    const results = await rag.retrieve('analytics dashboard stats', 'generate', 2);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('dashboard-stats');
  });

  it('returns empty array when AI_RAG_ENABLED is false', async () => {
    const rag = new RagService(makeConfig({ AI_RAG_ENABLED: 'false' }));
    const results = await rag.retrieve('Create a login form', 'generate', 2);
    expect(results).toEqual([]);
  });

  it('uses appContext alongside prompt when retrieving matching patterns', async () => {
    const rag = new RagService(makeConfig({}));
    const results = await rag.retrieve(
      'Create a card',
      'generate',
      2,
      'This is an ecommerce shop store with product prices and cart',
    );
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('product-card');
  });
});
