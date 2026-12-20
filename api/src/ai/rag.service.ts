import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import type { AiMode } from './dto/ai-generate.dto';
import { getSchemaRuntime, type SchemaRuntime } from './schema-loader';

export interface RagPattern {
  id: string;
  title: string;
  description: string;
  tags: string[];
  modes: AiMode[];
  example: Record<string, unknown>;
}

export interface RetrievedPattern {
  id: string;
  title: string;
  description: string;
  score: number;
  example: Record<string, unknown>;
}

const DEFAULT_EMBEDDING_MODEL = 'gemini-embedding-001';
const EMBED_TIMEOUT_MS = 3000;

const CURATED_PATTERNS: RagPattern[] = [
  {
    id: 'login-form',
    title: 'Login Card',
    description: 'Authentication login card with email input, password input, and primary sign-in button',
    tags: ['login', 'auth', 'sign in', 'email', 'password', 'form', 'authentication'],
    modes: ['generate', 'app'],
    example: {
      id: 'login-card',
      type: 'Card',
      props: { elevated: true },
      style: { padding: 24, gap: 16, borderRadius: 16, backgroundColor: '#ffffff' },
      children: [
        {
          id: 'login-title',
          type: 'Text',
          props: { text: 'Welcome back' },
          style: { fontSize: 22, fontWeight: 'bold', color: '#111827' },
          children: [],
        },
        {
          id: 'login-subtitle',
          type: 'Text',
          props: { text: 'Sign in to continue to your account' },
          style: { fontSize: 14, color: '#6b7280' },
          children: [],
        },
        {
          id: 'login-email',
          type: 'TextInput',
          props: { placeholder: 'Email address', keyboardType: 'email-address' },
          style: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
          children: [],
        },
        {
          id: 'login-password',
          type: 'TextInput',
          props: { placeholder: 'Password', secureTextEntry: true },
          style: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb' },
          children: [],
        },
        {
          id: 'login-submit',
          type: 'Button',
          props: { title: 'Sign In', color: '#4f46e5' },
          style: { borderRadius: 10 },
          children: [],
        },
      ],
    },
  },
  {
    id: 'dashboard-stats',
    title: 'Dashboard KPI & Activity',
    description: 'Analytics dashboard with metric KPI cards, progress bar, and recent activity list',
    tags: ['dashboard', 'analytics', 'metrics', 'kpi', 'stats', 'cards', 'progress'],
    modes: ['generate', 'app'],
    example: {
      id: 'dash-root',
      type: 'View',
      props: {},
      style: { padding: 16, gap: 16, backgroundColor: '#f9fafb' },
      children: [
        {
          id: 'dash-row',
          type: 'View',
          props: {},
          style: { flexDirection: 'row', gap: 12 },
          children: [
            {
              id: 'kpi-1',
              type: 'Card',
              props: { elevated: true },
              style: { flex: 1, padding: 16, gap: 6, borderRadius: 14, backgroundColor: '#ffffff' },
              children: [
                {
                  id: 'kpi-1-label',
                  type: 'Text',
                  props: { text: 'Active Users' },
                  style: { fontSize: 12, color: '#6b7280' },
                  children: [],
                },
                {
                  id: 'kpi-1-val',
                  type: 'Text',
                  props: { text: '12,480' },
                  style: { fontSize: 22, fontWeight: 'bold', color: '#111827' },
                  children: [],
                },
              ],
            },
            {
              id: 'kpi-2',
              type: 'Card',
              props: { elevated: true },
              style: { flex: 1, padding: 16, gap: 6, borderRadius: 14, backgroundColor: '#ffffff' },
              children: [
                {
                  id: 'kpi-2-label',
                  type: 'Text',
                  props: { text: 'Revenue' },
                  style: { fontSize: 12, color: '#6b7280' },
                  children: [],
                },
                {
                  id: 'kpi-2-val',
                  type: 'Text',
                  props: { text: '$48.2K' },
                  style: { fontSize: 22, fontWeight: 'bold', color: '#16a34a' },
                  children: [],
                },
              ],
            },
          ],
        },
        {
          id: 'dash-goal',
          type: 'Card',
          props: { elevated: true },
          style: { padding: 16, gap: 10, borderRadius: 14, backgroundColor: '#ffffff' },
          children: [
            {
              id: 'goal-title',
              type: 'Text',
              props: { text: 'Monthly Target' },
              style: { fontSize: 15, fontWeight: 'bold', color: '#111827' },
              children: [],
            },
            {
              id: 'goal-bar',
              type: 'ProgressBar',
              props: { progress: 74, color: '#4f46e5', trackColor: '#e5e7eb', height: 8 },
              style: {},
              children: [],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'product-card',
    title: 'E-Commerce Product Card',
    description: 'Product showcase card with image, category badge, title, price, and add-to-cart button',
    tags: ['product', 'ecommerce', 'shop', 'store', 'cart', 'price', 'card', 'item'],
    modes: ['generate', 'app'],
    example: {
      id: 'prod-card',
      type: 'Card',
      props: { elevated: true },
      style: { padding: 16, gap: 10, borderRadius: 16, backgroundColor: '#ffffff' },
      children: [
        {
          id: 'prod-img',
          type: 'Image',
          props: { source: 'https://picsum.photos/400/240', resizeMode: 'cover' },
          style: { height: 180, borderRadius: 12 },
          children: [],
        },
        {
          id: 'prod-badge',
          type: 'Badge',
          props: { text: 'New Arrival', variant: 'neutral' },
          style: {},
          children: [],
        },
        {
          id: 'prod-title',
          type: 'Text',
          props: { text: 'Wireless Headphones' },
          style: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
          children: [],
        },
        {
          id: 'prod-price-row',
          type: 'View',
          props: {},
          style: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
          children: [
            {
              id: 'prod-price',
              type: 'Text',
              props: { text: '$149.00' },
              style: { fontSize: 18, fontWeight: 'bold', color: '#4f46e5' },
              children: [],
            },
            {
              id: 'prod-cta',
              type: 'Button',
              props: { title: 'Add to Cart', color: '#111827' },
              style: { borderRadius: 10 },
              children: [],
            },
          ],
        },
      ],
    },
  },
  {
    id: 'settings-list',
    title: 'Settings & Preferences',
    description: 'Settings panel with toggle switches, dividers, and account preference rows',
    tags: ['settings', 'preferences', 'toggle', 'switch', 'notifications', 'account', 'profile'],
    modes: ['generate', 'app'],
    example: {
      id: 'settings-card',
      type: 'Card',
      props: { elevated: true },
      style: { padding: 16, gap: 12, borderRadius: 16, backgroundColor: '#ffffff' },
      children: [
        {
          id: 'settings-heading',
          type: 'Text',
          props: { text: 'Preferences' },
          style: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
          children: [],
        },
        {
          id: 'settings-row-1',
          type: 'View',
          props: {},
          style: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
          children: [
            {
              id: 'settings-label-1',
              type: 'Text',
              props: { text: 'Push Notifications' },
              style: { fontSize: 15, color: '#111827' },
              children: [],
            },
            {
              id: 'settings-switch-1',
              type: 'Switch',
              props: { value: true },
              style: {},
              children: [],
            },
          ],
        },
        {
          id: 'settings-div',
          type: 'Divider',
          props: { color: '#e5e7eb', thickness: 1 },
          style: {},
          children: [],
        },
        {
          id: 'settings-row-2',
          type: 'View',
          props: {},
          style: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
          children: [
            {
              id: 'settings-label-2',
              type: 'Text',
              props: { text: 'Email Digest' },
              style: { fontSize: 15, color: '#111827' },
              children: [],
            },
            {
              id: 'settings-switch-2',
              type: 'Switch',
              props: { value: false },
              style: {},
              children: [],
            },
          ],
        },
      ],
    },
  },
];

@Injectable()
export class RagService {
  private readonly logger = new Logger(RagService.name);
  private readonly apiKey: string | undefined;
  private readonly enabled: boolean;
  private readonly embeddingModel: string;
  private client: GoogleGenAI | null = null;
  private patterns: RagPattern[] | null = null;
  private patternEmbeddings = new Map<string, number[]>();
  private indexPromise: Promise<void> | null = null;
  private embeddingsDisabled = false;

  constructor(private readonly config: ConfigService) {
    const rawKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    this.apiKey = rawKey && rawKey.length > 0 ? rawKey : undefined;
    const flag = this.config.get<string>('AI_RAG_ENABLED')?.trim().toLowerCase();
    this.enabled = flag !== 'false';
    this.embeddingModel =
      this.config.get<string>('AI_EMBEDDING_MODEL')?.trim() || DEFAULT_EMBEDDING_MODEL;
  }

  /**
   * Retrieves top-k matching UI patterns for the given prompt.
   * Never throws: on any embedding or runtime failure, falls back to lexical
   * matching or returns an empty array so AI generation is never disrupted.
   */
  async retrieve(
    query: string,
    mode: AiMode,
    topK = 2,
    appContext?: string,
  ): Promise<RetrievedPattern[]> {
    const combinedQuery = appContext?.trim()
      ? `${query.trim()}\n${appContext.trim()}`
      : query.trim();

    if (!this.enabled || !combinedQuery || topK <= 0) {
      return [];
    }

    try {
      const candidates = this.getPatterns().filter((p) => p.modes.includes(mode));
      if (candidates.length === 0) return [];

      if (this.apiKey && !this.embeddingsDisabled) {
        await this.ensureIndexed(candidates);
        if (!this.embeddingsDisabled && this.patternEmbeddings.size > 0) {
          const queryVec = await this.embedText(combinedQuery);
          if (queryVec) {
            return this.rankByVector(candidates, queryVec, topK);
          }
        }
      }

      return this.rankByLexical(candidates, combinedQuery, topK);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`RAG retrieval skipped due to error: ${message}`);
      return [];
    }
  }

  private getPatterns(): RagPattern[] {
    if (this.patterns) return this.patterns;

    const combined: RagPattern[] = [...CURATED_PATTERNS];
    try {
      const runtime: SchemaRuntime = getSchemaRuntime();
      if (runtime.blocks?.length) {
        for (const block of runtime.blocks) {
          let seq = 0;
          const example = block.build((type) => `pat_${block.id}_${type.toLowerCase()}_${++seq}`);
          combined.push({
            id: `block:${block.id}`,
            title: block.name,
            description: block.description,
            tags: [block.id.replace(/-/g, ' '), block.name.toLowerCase()],
            modes: ['generate', 'app'],
            example,
          });
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Could not load schema blocks for RAG: ${message}`);
    }

    this.patterns = combined;
    return combined;
  }

  private getClient(): GoogleGenAI {
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey! });
    }
    return this.client;
  }

  private async ensureIndexed(patterns: RagPattern[]): Promise<void> {
    const missing = patterns.filter((p) => !this.patternEmbeddings.has(p.id));
    if (missing.length === 0) return;

    if (!this.indexPromise) {
      this.indexPromise = (async () => {
        try {
          for (const pattern of missing) {
            const text = `${pattern.title}. ${pattern.description}. Keywords: ${pattern.tags.join(', ')}`;
            const vec = await this.embedText(text);
            if (!vec) {
              this.embeddingsDisabled = true;
              break;
            }
            this.patternEmbeddings.set(pattern.id, vec);
          }
        } finally {
          this.indexPromise = null;
        }
      })();
    }

    await this.indexPromise;
  }

  private async embedText(text: string): Promise<number[] | null> {
    try {
      const call = this.getClient().models.embedContent({
        model: this.embeddingModel,
        contents: text,
      });
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Embedding request timed out')), EMBED_TIMEOUT_MS),
      );
      const res = await Promise.race([call, timeout]);
      const values = res.embeddings?.[0]?.values;
      if (!Array.isArray(values) || values.length === 0) {
        return null;
      }
      return values;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Embedding failed (${this.embeddingModel}), using lexical fallback: ${message}`);
      return null;
    }
  }

  private rankByVector(
    candidates: RagPattern[],
    queryVec: number[],
    topK: number,
  ): RetrievedPattern[] {
    const scored: RetrievedPattern[] = [];
    for (const p of candidates) {
      const vec = this.patternEmbeddings.get(p.id);
      if (!vec) continue;
      const score = cosineSimilarity(queryVec, vec);
      if (score > 0) {
        scored.push({
          id: p.id,
          title: p.title,
          description: p.description,
          score,
          example: p.example,
        });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  private rankByLexical(
    candidates: RagPattern[],
    query: string,
    topK: number,
  ): RetrievedPattern[] {
    const queryTokens = tokenize(query);
    if (queryTokens.size === 0) return [];

    const scored: RetrievedPattern[] = [];
    for (const p of candidates) {
      const hayTokens = tokenize(`${p.title} ${p.description} ${p.tags.join(' ')}`);
      let overlap = 0;
      for (const token of queryTokens) {
        if (hayTokens.has(token)) overlap++;
      }
      if (overlap > 0) {
        const score = overlap / Math.sqrt(queryTokens.size * Math.max(hayTokens.size, 1));
        scored.push({
          id: p.id,
          title: p.title,
          description: p.description,
          score,
          example: p.example,
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2),
  );
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
