import { randomUUID } from 'node:crypto';
import {
  BadGatewayException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import type {
  AiGenerateRequestDto,
  AiGenerateResponseDto,
  AiMode,
  AiPatchOperationDto,
  AiStatusResponseDto,
} from './dto/ai-generate.dto';
import { getSchemaRuntime, type SchemaRuntime } from './schema-loader';
import { RagService, type RetrievedPattern } from './rag.service';

const MAX_GENERATED_NODES = 200;
const MAX_GENERATED_DEPTH = 20;

interface RawNode {
  id: string;
  type: string;
  props: Record<string, unknown>;
  style: Record<string, unknown>;
  children: RawNode[];
  [key: string]: unknown;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly maxOutputTokens: number;
  private client: GoogleGenAI | null = null;

  constructor(
    private readonly config: ConfigService,
    @Optional() private readonly ragService?: RagService,
  ) {
    const rawKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    this.apiKey = rawKey && rawKey.length > 0 ? rawKey : undefined;
    this.model = this.config.get<string>('AI_MODEL') ?? 'gemini-2.5-flash';
    this.maxOutputTokens = this.config.get<number>('AI_MAX_OUTPUT_TOKENS') ?? 8192;
  }

  getStatus(): AiStatusResponseDto {
    return {
      enabled: Boolean(this.apiKey),
      model: this.model,
    };
  }

  async generate(dto: AiGenerateRequestDto): Promise<AiGenerateResponseDto> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException(
        'AI assistant is not configured. Set GEMINI_API_KEY in the API environment.',
      );
    }

    const mode: AiMode = dto.mode ?? 'generate';
    const runtime = getSchemaRuntime();
    const systemInstruction = this.buildSystemInstruction(runtime, mode);
    let retrievedPatterns: RetrievedPattern[] = [];
    if (this.ragService && mode !== 'edit') {
      try {
        retrievedPatterns = dto.appContext
          ? await this.ragService.retrieve(dto.prompt, mode, 2, dto.appContext)
          : await this.ragService.retrieve(dto.prompt, mode, 2);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(`RAG retrieval failed, continuing without examples: ${message}`);
      }
    }
    const userPrompt = this.buildUserPrompt(dto, mode, retrievedPatterns);

    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    if (dto.history?.length) {
      for (const msg of dto.history) {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }],
        });
      }
    }
    contents.push({ role: 'user', parts: [{ text: userPrompt }] });

    let lastError = 'Unknown AI generation error';
    for (let attempt = 1; attempt <= 2; attempt++) {
      const rawText = await this.callGemini(systemInstruction, contents);
      const result = this.parseAndValidate(rawText, mode, runtime);

      if (result.ok) {
        return result.response;
      }

      lastError = result.error;
      this.logger.warn(`AI output validation failed (attempt ${attempt}/2): ${lastError}`);

      if (attempt === 1) {
        contents.push({ role: 'model', parts: [{ text: rawText }] });
        contents.push({
          role: 'user',
          parts: [
            {
              text:
                `Your previous JSON failed schema validation:\n${lastError}\n\n` +
                'Fix the issues and return ONLY valid JSON matching the required format.',
            },
          ],
        });
      }
    }

    throw new BadGatewayException(`AI could not produce a valid component tree: ${lastError}`);
  }

  private getClient(): GoogleGenAI {
    if (!this.client) {
      const configuredVersion = this.config.get<string>('AI_API_VERSION')?.trim();
      const apiVersion =
        configuredVersion || (/-(preview|exp)\b/i.test(this.model) ? 'v1beta' : undefined);
      this.client = new GoogleGenAI({
        apiKey: this.apiKey!,
        ...(apiVersion ? { apiVersion } : {}),
      });
    }
    return this.client;
  }

  private async callGemini(
    systemInstruction: string,
    contents: { role: 'user' | 'model'; parts: { text: string }[] }[],
  ): Promise<string> {
    try {
      const response = await this.getClient().models.generateContent({
        model: this.model,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          maxOutputTokens: this.maxOutputTokens,
          temperature: 0.4,
        },
      });
      const text = response.text?.trim();
      if (!text) {
        throw new BadGatewayException('AI provider returned an empty response');
      }
      return text;
    } catch (err) {
      if (err instanceof BadGatewayException) throw err;
      const message = err instanceof Error ? err.message : 'Upstream AI request failed';
      this.logger.error(`Gemini API error: ${message}`);
      throw new BadGatewayException(`AI provider error: ${message}`);
    }
  }

  private buildSystemInstruction(runtime: SchemaRuntime, mode: AiMode): string {
    const componentsSummary = runtime.listComponents().map((c) => ({
      type: c.type,
      category: c.category,
      acceptsChildren: c.acceptsChildren,
      description: c.description,
      defaultProps: c.defaultProps,
      fields: c.fields.map((f) => ({
        key: f.key,
        kind: f.kind,
        ...(f.options ? { options: f.options } : {}),
      })),
    }));

    const styleSummary = runtime.styleFields.map((s) => ({
      key: s.key,
      group: s.group,
      kind: s.kind,
      ...(s.options ? { options: s.options } : {}),
    }));

    const outputFormat =
      mode === 'app'
        ? `Return a single JSON object with shape:
{
  "summary": "Short 1-sentence description of the multi-screen app",
  "screens": [
    {
      "id": "screen-home",
      "name": "Home",
      "root": { "id": "root-home", "type": "View", "props": {}, "style": { "flex": 1 }, "children": [ ... ] }
    }
  ]
}`
        : mode === 'generate'
          ? `Return a single JSON object with shape:
{
  "summary": "Short 1-sentence description of what you built",
  "node": {
    "id": "unique-id",
    "type": "<ComponentType>",
    "props": { ... },
    "style": { ... },
    "children": [ ... ]
  }
}`
          : `Return a single JSON object with shape:
{
  "summary": "Short 1-sentence description of the changes",
  "operations": [
    { "type": "updateProps", "targetId": "<nodeId>", "patch": { ... } },
    { "type": "updateStyle", "targetId": "<nodeId>", "patch": { ... } },
    { "type": "addNode", "targetId": "<parentNodeId>", "index": 0, "node": { "id": "...", "type": "...", "props": {}, "style": {}, "children": [] } },
    { "type": "removeNode", "targetId": "<nodeId>" },
    { "type": "moveNode", "targetId": "<nodeId>", "newParentId": "<parentNodeId>", "index": 0 },
    { "type": "replaceNode", "targetId": "<nodeId>", "node": { "id": "...", "type": "...", "props": {}, "style": {}, "children": [] } },
    { "type": "updateLogic", "targetId": "<nodeId>", "actions": [ ... ], "conditionalBehaviors": [ ... ] }
  ]
}
EDIT RULES:
- Use exact node IDs from the Active screen tree or Selected node context.
- You may emit multiple operations in one response (for example, multiple removeNode operations to remove several items, or updateStyle + addNode + updateLogic).
- Never target the screen root node with removeNode or replaceNode.
- "index" on addNode and "newParentId" / "index" on moveNode are optional.
- On updateLogic, provide "actions" and/or "conditionalBehaviors" arrays to replace the target node's logic.`;

    return [
      'You are an expert mobile & web UI builder assistant for Dhoop App Builder.',
      'You generate and edit component trees using ONLY the registered Dhoop components and style keys.',
      '',
      'STRICT RULES:',
      '1. Output ONLY valid JSON. No markdown fences, no commentary outside JSON.',
      '2. Every node MUST have: "id" (non-empty string), "type" (from the allowed list), "props" (object), "style" (object), and "children" (array).',
      '3. Components with acceptsChildren: false MUST have "children": [].',
      '4. Use ONLY style keys listed in STYLE_FIELDS. Colors must be hex (#RGB, #RRGGBB, or #RRGGBBAA), rgb()/rgba(), or "transparent" (do not use named colors like "white" or "red").',
      '5. Use clean spacing, padding, gap, borderRadius, and colors matching the provided theme when given.',
      '6. LOGIC & INTERACTIVITY: Nodes may optionally include "actions" (array of { id, type, trigger, ... }) and "conditionalBehaviors" (array of { id, condition: { operator, variableId?, requestId?, path?, inputNodeId?, value? }, actions: [...] }).',
      '   - Allowed triggers: "onPress" (default), "onLoad", "onChange", "onFocus", "onSubmit".',
      '   - Allowed action types & fields: "navigate" (screenId), "apiRequest" (requestId), "setVariable" (variableId, value), "toggleVariable" (variableId), "incrementVariable" (variableId, value?), "decrementVariable" (variableId, value?), "showMessage" (message), "wait" (delayMs), "setVisibility" (targetNodeId, visible).',
      '   - Allowed condition operators: "equals", "notEquals", "contains", "greaterThan", "lessThan", "isEmpty", "isNotEmpty", "exists", "notExists".',
      '',
      outputFormat,
      '',
      `ALLOWED_COMPONENTS:\n${JSON.stringify(componentsSummary)}`,
      '',
      `ALLOWED_STYLE_FIELDS:\n${JSON.stringify(styleSummary)}`,
    ].join('\n');
  }

  private buildUserPrompt(
    dto: AiGenerateRequestDto,
    mode: AiMode,
    retrievedPatterns: RetrievedPattern[] = [],
  ): string {
    const parts: string[] = [`Mode: ${mode}`, `User request: ${dto.prompt}`];
    if (dto.appContext?.trim()) {
      parts.push(
        `App context (always follow these app details, theme & guidelines):\n${dto.appContext.trim()}`,
      );
    }
    if (dto.screenName) parts.push(`Active screen: ${dto.screenName}`);
    if (dto.screenIds?.length) parts.push(`Existing screen IDs (for navigateTo): ${JSON.stringify(dto.screenIds)}`);
    if (dto.parentNodeType) parts.push(`Target parent container type: ${dto.parentNodeType}`);
    if (dto.theme) parts.push(`App theme: ${JSON.stringify(dto.theme)}`);
    if (dto.selectedNodeId) parts.push(`Currently selected node ID ("this"): ${dto.selectedNodeId}`);
    if (dto.variables?.length) parts.push(`Project variables: ${JSON.stringify(dto.variables)}`);
    if (dto.apiRequests?.length) parts.push(`Project API requests: ${JSON.stringify(dto.apiRequests)}`);
    if (dto.screenRoot) parts.push(`Active screen tree (full screen JSON): ${JSON.stringify(dto.screenRoot)}`);
    if (dto.selectedNode) parts.push(`Selected node context: ${JSON.stringify(dto.selectedNode)}`);
    if (retrievedPatterns.length > 0) {
      parts.push(
        `Reference UI patterns (use as structural/styling inspiration; adapt to the user request and keep valid schema):\n${JSON.stringify(
          retrievedPatterns.map((p) => ({
            title: p.title,
            description: p.description,
            example: p.example,
          })),
        )}`,
      );
    }
    return parts.join('\n\n');
  }

  private parseAndValidate(
    rawText: string,
    mode: AiMode,
    runtime: SchemaRuntime,
  ): { ok: true; response: AiGenerateResponseDto } | { ok: false; error: string } {
    let parsed: unknown;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (e) {
      return {
        ok: false,
        error: `Invalid JSON: ${e instanceof Error ? e.message : 'parse error'}`,
      };
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, error: 'Response must be a JSON object' };
    }

    const record = parsed as Record<string, unknown>;
    const summary =
      typeof record.summary === 'string' && record.summary.trim().length > 0
        ? record.summary.trim()
        : 'Generated UI update';

    if (mode === 'app') {
      if (!Array.isArray(record.screens) || record.screens.length === 0) {
        return { ok: false, error: 'App mode requires a non-empty "screens" array' };
      }
      const validatedScreens: Array<{ id: string; name: string; root: Record<string, unknown> }> = [];
      for (let i = 0; i < record.screens.length; i++) {
        const scr = record.screens[i] as Record<string, unknown>;
        if (typeof scr !== 'object' || scr === null) {
          return { ok: false, error: `screens[${i}] must be an object` };
        }
        const id = typeof scr.id === 'string' && scr.id.trim().length > 0 ? scr.id.trim() : `ai-screen-${i + 1}`;
        const name = typeof scr.name === 'string' && scr.name.trim().length > 0 ? scr.name.trim() : `Screen ${i + 1}`;
        const validation = this.validateNodeTree(scr.root, runtime);
        if (!validation.ok) return { ok: false, error: `screens[${i}].root: ${validation.error}` };
        this.assignFreshIds(validation.node);
        validatedScreens.push({ id, name, root: validation.node });
      }
      return {
        ok: true,
        response: {
          mode,
          summary,
          screens: validatedScreens,
          model: this.model,
        },
      };
    }

    if (mode === 'generate') {
      const validation = this.validateNodeTree(record.node, runtime);
      if (!validation.ok) return validation;
      this.assignFreshIds(validation.node);
      return {
        ok: true,
        response: {
          mode,
          summary,
          node: validation.node,
          model: this.model,
        },
      };
    }

    if (!Array.isArray(record.operations) || record.operations.length === 0) {
      return { ok: false, error: 'Edit mode requires a non-empty "operations" array' };
    }

    const validatedOps: AiPatchOperationDto[] = [];
    for (let i = 0; i < record.operations.length; i++) {
      const op = record.operations[i] as Record<string, unknown>;
      if (typeof op !== 'object' || op === null) {
        return { ok: false, error: `operations[${i}] must be an object` };
      }
      const type = op.type;
      const targetId = op.targetId;
      if (typeof targetId !== 'string' || targetId.trim().length === 0) {
        return { ok: false, error: `operations[${i}].targetId must be a non-empty string` };
      }

      if (type === 'updateProps' || type === 'updateStyle') {
        if (typeof op.patch !== 'object' || op.patch === null || Array.isArray(op.patch)) {
          return { ok: false, error: `operations[${i}].patch must be an object` };
        }
        validatedOps.push({ type, targetId, patch: op.patch as Record<string, unknown> });
      } else if (type === 'addNode') {
        const validation = this.validateNodeTree(op.node, runtime);
        if (!validation.ok) {
          return { ok: false, error: `operations[${i}].node: ${validation.error}` };
        }
        if (op.index !== undefined && (!Number.isInteger(op.index) || (op.index as number) < 0)) {
          return { ok: false, error: `operations[${i}].index must be a non-negative integer` };
        }
        this.assignFreshIds(validation.node);
        validatedOps.push({
          type,
          targetId,
          node: validation.node,
          ...(op.index !== undefined ? { index: op.index as number } : {}),
        });
      } else if (type === 'removeNode') {
        validatedOps.push({ type, targetId });
      } else if (type === 'moveNode') {
        if (op.newParentId !== undefined && (typeof op.newParentId !== 'string' || op.newParentId.trim().length === 0)) {
          return { ok: false, error: `operations[${i}].newParentId must be a non-empty string` };
        }
        if (op.index !== undefined && (!Number.isInteger(op.index) || (op.index as number) < 0)) {
          return { ok: false, error: `operations[${i}].index must be a non-negative integer` };
        }
        validatedOps.push({
          type,
          targetId,
          ...(op.newParentId !== undefined ? { newParentId: (op.newParentId as string).trim() } : {}),
          ...(op.index !== undefined ? { index: op.index as number } : {}),
        });
      } else if (type === 'replaceNode') {
        const validation = this.validateNodeTree(op.node, runtime);
        if (!validation.ok) {
          return { ok: false, error: `operations[${i}].node: ${validation.error}` };
        }
        this.assignFreshIds(validation.node);
        validatedOps.push({ type, targetId, node: validation.node });
      } else if (type === 'updateLogic') {
        if (op.actions === undefined && op.conditionalBehaviors === undefined) {
          return { ok: false, error: `operations[${i}] updateLogic requires "actions" or "conditionalBehaviors"` };
        }
        const validatedActions: Array<Record<string, unknown>> | undefined = op.actions !== undefined ? [] : undefined;
        if (op.actions !== undefined) {
          if (!Array.isArray(op.actions)) {
            return { ok: false, error: `operations[${i}].actions must be an array` };
          }
          for (let j = 0; j < op.actions.length; j++) {
            const rawAct = op.actions[j];
            if (typeof rawAct !== 'object' || rawAct === null || Array.isArray(rawAct)) {
              return { ok: false, error: `operations[${i}].actions[${j}] must be an object` };
            }
            const act = { ...(rawAct as Record<string, unknown>) };
            if (typeof act.id !== 'string' || act.id.trim().length === 0) {
              act.id = `ai_act_${randomUUID().slice(0, 8)}`;
            }
            if (runtime.logicActionSchema) {
              const check = runtime.logicActionSchema.safeParse(act);
              if (!check.success) {
                const msg = check.error.issues[0]?.message ?? 'Invalid logic action';
                return { ok: false, error: `operations[${i}].actions[${j}]: ${msg}` };
              }
              validatedActions!.push(check.data);
            } else {
              validatedActions!.push(act);
            }
          }
        }
        const validatedBehaviors: Array<Record<string, unknown>> | undefined =
          op.conditionalBehaviors !== undefined ? [] : undefined;
        if (op.conditionalBehaviors !== undefined) {
          if (!Array.isArray(op.conditionalBehaviors)) {
            return { ok: false, error: `operations[${i}].conditionalBehaviors must be an array` };
          }
          for (let j = 0; j < op.conditionalBehaviors.length; j++) {
            const rawBeh = op.conditionalBehaviors[j];
            if (typeof rawBeh !== 'object' || rawBeh === null || Array.isArray(rawBeh)) {
              return { ok: false, error: `operations[${i}].conditionalBehaviors[${j}] must be an object` };
            }
            const beh = { ...(rawBeh as Record<string, unknown>) };
            if (typeof beh.id !== 'string' || beh.id.trim().length === 0) {
              beh.id = `ai_beh_${randomUUID().slice(0, 8)}`;
            }
            if (Array.isArray(beh.actions)) {
              beh.actions = beh.actions.map((a) => {
                if (typeof a === 'object' && a !== null && !Array.isArray(a)) {
                  const rec = { ...(a as Record<string, unknown>) };
                  if (typeof rec.id !== 'string' || rec.id.trim().length === 0) {
                    rec.id = `ai_act_${randomUUID().slice(0, 8)}`;
                  }
                  return rec;
                }
                return a;
              });
            }
            if (runtime.conditionalBehaviorSchema) {
              const check = runtime.conditionalBehaviorSchema.safeParse(beh);
              if (!check.success) {
                const msg = check.error.issues[0]?.message ?? 'Invalid conditional behavior';
                return { ok: false, error: `operations[${i}].conditionalBehaviors[${j}]: ${msg}` };
              }
              validatedBehaviors!.push(check.data);
            } else {
              validatedBehaviors!.push(beh);
            }
          }
        }
        validatedOps.push({
          type,
          targetId,
          ...(validatedActions !== undefined ? { actions: validatedActions } : {}),
          ...(validatedBehaviors !== undefined ? { conditionalBehaviors: validatedBehaviors } : {}),
        });
      } else {
        return { ok: false, error: `operations[${i}].type "${String(type)}" is not supported` };
      }
    }

    return {
      ok: true,
      response: {
        mode,
        summary,
        operations: validatedOps,
        model: this.model,
      },
    };
  }

  private validateNodeTree(
    rawNode: unknown,
    runtime: SchemaRuntime,
  ): { ok: true; node: RawNode } | { ok: false; error: string } {
    const structural = runtime.nodeSchema.safeParse(rawNode);
    if (!structural.success) {
      const issue = structural.error.issues[0];
      const path = issue?.path?.length ? issue.path.join('.') : 'node';
      return { ok: false, error: `${path}: ${issue?.message ?? 'Invalid node structure'}` };
    }

    let count = 0;
    const check = (node: RawNode, path: string, depth: number): string | null => {
      if (depth > MAX_GENERATED_DEPTH) {
        return `${path} exceeds max depth of ${MAX_GENERATED_DEPTH}`;
      }
      if (++count > MAX_GENERATED_NODES) {
        return `Generated tree exceeds max of ${MAX_GENERATED_NODES} nodes`;
      }

      const def = runtime.getComponent(node.type);
      if (!def) {
        return `${path}.type "${node.type}" is not a registered component`;
      }

      const propsCheck = def.propsSchema.safeParse(node.props);
      if (!propsCheck.success) {
        const issue = propsCheck.error.issues[0];
        return `${path}.props (${node.type}): ${issue?.message ?? 'invalid props'}`;
      }

      if (!def.acceptsChildren && node.children.length > 0) {
        return `${path} (${node.type}) does not accept children`;
      }

      for (let i = 0; i < node.children.length; i++) {
        const err = check(node.children[i], `${path}.children[${i}]`, depth + 1);
        if (err) return err;
      }
      return null;
    };

    const validatedNode = structural.data as unknown as RawNode;
    const err = check(validatedNode, 'node', 1);
    if (err) return { ok: false, error: err };
    return { ok: true, node: validatedNode };
  }

  private assignFreshIds(node: RawNode): void {
    const prefix = node.type.toLowerCase().replace(/[^a-z0-9]/g, '');
    node.id = `ai_${prefix}_${randomUUID().slice(0, 8)}`;
    for (const child of node.children) {
      this.assignFreshIds(child);
    }
  }
}
