import { randomUUID } from 'node:crypto';
import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import type {
  AiFlowBlockDto,
  AiFlowGraphDto,
  AiFlowRequestDto,
  AiFlowResponseDto,
  AiFlowWireDto,
} from './dto/ai-flow.dto';

interface FlowKindSpec {
  category: 'trigger' | 'logic' | 'action';
  outs: number;
  a?: string;
  b?: string;
  description: string;
}

export const FLOW_BLOCK_SPECS: Record<string, FlowKindSpec> = {
  // Triggers
  tap: { category: 'trigger', outs: 1, a: 'elementId', b: 'optional: onPress | onDoublePress | onLongPress', description: 'When an element is tapped' },
  load: { category: 'trigger', outs: 1, a: 'screenId', description: 'When a screen loads' },
  change: { category: 'trigger', outs: 1, a: 'elementId', description: 'When an input element changes' },
  submit: { category: 'trigger', outs: 1, a: 'elementId', description: 'When a form/input is submitted' },
  appLaunch: { category: 'trigger', outs: 1, description: 'On app launch' },
  itemSelect: { category: 'trigger', outs: 1, a: 'elementId', description: 'On list/picker item selection' },
  apiResponse: { category: 'trigger', outs: 1, a: 'requestId', description: 'On API response' },
  timer: { category: 'trigger', outs: 1, a: 'seconds (string)', description: 'On timer interval' },
  notification: { category: 'trigger', outs: 1, description: 'On notification received' },
  varChange: { category: 'trigger', outs: 1, a: 'variableId', description: 'On variable change' },
  navigateEvent: { category: 'trigger', outs: 1, a: 'screenId', description: 'On page navigation' },
  visibilityEvent: { category: 'trigger', outs: 1, a: 'elementId', description: 'On element visibility change' },
  permission: { category: 'trigger', outs: 1, a: 'permission name', description: 'On permission change' },
  network: { category: 'trigger', outs: 1, description: 'On network status change' },

  // Logic
  if: { category: 'logic', outs: 2, a: 'variableId', b: 'expected value (port 0=Yes, port 1=No)', description: 'If condition' },
  elseIf: { category: 'logic', outs: 2, a: 'variableId', b: 'expected value (port 0=Yes, port 1=No)', description: 'Else If condition' },
  switchCase: { category: 'logic', outs: 3, a: 'variableId', b: 'comma-separated cases e.g. "a,b" (port 0=Case1, 1=Case2, 2=Default)', description: 'Switch statement' },
  andGate: { category: 'logic', outs: 2, a: 'varId=val', b: 'varId=val (port 0=Yes, port 1=No)', description: 'AND gate' },
  orGate: { category: 'logic', outs: 2, a: 'varId=val', b: 'varId=val (port 0=Yes, port 1=No)', description: 'OR gate' },
  notGate: { category: 'logic', outs: 2, a: 'variableId (port 0=Yes, port 1=No)', description: 'NOT gate' },
  set: { category: 'logic', outs: 1, a: 'variableId', b: 'value', description: 'Set variable' },
  createVar: { category: 'logic', outs: 1, a: 'variableName', b: 'initialValue', description: 'Create variable' },
  getVar: { category: 'logic', outs: 1, a: 'variableId', b: 'targetVariableId', description: 'Get variable' },
  updateVar: { category: 'logic', outs: 1, a: 'variableId', b: 'newValue', description: 'Update variable' },
  deleteVar: { category: 'logic', outs: 1, a: 'variableId', description: 'Delete variable' },
  toggle: { category: 'logic', outs: 1, a: 'variableId', description: 'Toggle boolean variable' },
  inc: { category: 'logic', outs: 1, a: 'variableId', description: 'Increment variable (+1)' },
  dec: { category: 'logic', outs: 1, a: 'variableId', description: 'Decrement variable (-1)' },
  arrayPush: { category: 'logic', outs: 1, a: 'variableId', b: 'item value', description: 'Append to array variable' },
  arrayRemove: { category: 'logic', outs: 1, a: 'variableId', b: 'item or index', description: 'Remove from array variable' },
  objGet: { category: 'logic', outs: 1, a: 'variableId', b: 'prop:targetVariableId', description: 'Get object property' },
  objSet: { category: 'logic', outs: 1, a: 'variableId', b: 'prop:value', description: 'Set object property' },
  dataOp: { category: 'logic', outs: 1, a: 'variableId', b: 'category.op:arg:targetVar', description: 'Data operation' },
  loop: { category: 'logic', outs: 2, a: 'variableId', b: 'JSON loop config (port 0=Body, port 1=Done)', description: 'Loop' },
  wait: { category: 'logic', outs: 1, a: 'seconds (string, e.g. "1.5")', description: 'Delay before next block' },

  // Actions
  api: { category: 'action', outs: 2, a: 'requestId', b: 'optional result variableId (port 0=Success, port 1=Error)', description: 'Run API request' },
  go: { category: 'action', outs: 1, a: 'screenId', description: 'Navigate to screen' },
  back: { category: 'action', outs: 1, description: 'Go back to previous screen' },
  openUrl: { category: 'action', outs: 1, a: 'url', description: 'Open external URL' },
  show: { category: 'action', outs: 1, a: 'elementId', description: 'Show element' },
  hide: { category: 'action', outs: 1, a: 'elementId', description: 'Hide element' },
  style: { category: 'action', outs: 1, a: 'elementId', b: 'prop:value or JSON style patch', description: 'Change element style' },
  toast: { category: 'action', outs: 1, a: 'message text', description: 'Show toast message' },
};

const MAX_FLOW_BLOCKS = 80;
const MAX_FLOW_WIRES = 160;

@Injectable()
export class AiFlowService {
  private readonly logger = new Logger(AiFlowService.name);
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly maxOutputTokens: number;
  private client: GoogleGenAI | null = null;

  constructor(private readonly config: ConfigService) {
    const rawKey = this.config.get<string>('GEMINI_API_KEY')?.trim();
    this.apiKey = rawKey && rawKey.length > 0 ? rawKey : undefined;
    this.model = this.config.get<string>('AI_MODEL') ?? 'gemini-2.5-flash';
    this.maxOutputTokens = this.config.get<number>('AI_MAX_OUTPUT_TOKENS') ?? 8192;
  }

  async generateFlow(dto: AiFlowRequestDto): Promise<AiFlowResponseDto> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException(
        'AI assistant is not configured. Set GEMINI_API_KEY in the API environment.',
      );
    }

    const systemInstruction = this.buildSystemInstruction();
    const userPrompt = this.buildUserPrompt(dto);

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

    let lastError = 'Unknown AI flow generation error';
    for (let attempt = 1; attempt <= 2; attempt++) {
      const rawText = await this.callGemini(systemInstruction, contents);
      const result = this.parseAndValidate(rawText);
      if (result.ok) {
        return result.response;
      }

      lastError = result.error;
      this.logger.warn(`AI flow validation failed (attempt ${attempt}/2): ${lastError}`);

      if (attempt === 1) {
        contents.push({ role: 'model', parts: [{ text: rawText }] });
        contents.push({
          role: 'user',
          parts: [
            {
              text:
                `Your previous JSON failed flow validation:\n${lastError}\n\n` +
                'Fix the issues and return ONLY valid JSON matching the required format.',
            },
          ],
        });
      }
    }

    throw new BadGatewayException(`AI could not produce a valid logic flow: ${lastError}`);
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
          temperature: 0.3,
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

  private buildSystemInstruction(): string {
    return [
      'You are an expert visual logic & automation flow builder for Dhoop App Builder.',
      'You generate and update node-and-wire logic flows using ONLY the allowed block kinds.',
      '',
      'STRICT RULES:',
      '1. Output ONLY valid JSON. No markdown fences, no commentary outside JSON.',
      '2. Return a single JSON object with shape:',
      '{',
      '  "summary": "Short 1-sentence description of the logic flow",',
      '  "flow": {',
      '    "blocks": [',
      '      { "id": "b1", "kind": "tap", "x": 96, "y": 96, "a": "<elementId>", "b": "" }',
      '    ],',
      '    "wires": [',
      '      { "from": "b1", "port": 0, "to": "b2" }',
      '    ]',
      '  }',
      '}',
      '3. Every block MUST have: "id" (unique non-empty string), "kind" (from ALLOWED_BLOCK_KINDS), "x" (number), "y" (number), "a" (string, "" if unused), "b" (string, "" if unused).',
      '4. Every wire MUST have: "from" (existing block id), "port" (0-based integer < outs count of source block), "to" (existing block id, not equal to from).',
      '5. Use exact IDs from the provided Screens, Elements, Variables, and API Requests whenever wiring targets.',
      '6. If currentFlow is provided and the user asks to modify or extend it, preserve existing unaffected blocks/wires and apply the requested changes.',
      '7. Lay out blocks cleanly left-to-right (x increments by ~288, y increments by ~144 for parallel branches).',
      '',
      `ALLOWED_BLOCK_KINDS:\n${JSON.stringify(FLOW_BLOCK_SPECS)}`,
    ].join('\n');
  }

  private buildUserPrompt(dto: AiFlowRequestDto): string {
    const parts: string[] = [`User request: ${dto.prompt}`];
    if (dto.flowName) parts.push(`Active flow name: ${dto.flowName}`);
    if (dto.screens?.length) parts.push(`Project screens: ${JSON.stringify(dto.screens)}`);
    if (dto.elements?.length) parts.push(`Project UI elements: ${JSON.stringify(dto.elements)}`);
    if (dto.variables?.length) parts.push(`Project variables: ${JSON.stringify(dto.variables)}`);
    if (dto.apiRequests?.length) parts.push(`Project API requests: ${JSON.stringify(dto.apiRequests)}`);
    if (dto.currentFlow) parts.push(`Current flow graph: ${JSON.stringify(dto.currentFlow)}`);
    return parts.join('\n\n');
  }

  parseAndValidate(
    rawText: string,
  ): { ok: true; response: AiFlowResponseDto } | { ok: false; error: string } {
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
        : 'Generated logic flow';

    const rawFlow = record.flow;
    if (typeof rawFlow !== 'object' || rawFlow === null || Array.isArray(rawFlow)) {
      return { ok: false, error: 'Response requires a "flow" object' };
    }

    const flowObj = rawFlow as Record<string, unknown>;
    if (!Array.isArray(flowObj.blocks) || flowObj.blocks.length === 0) {
      return { ok: false, error: 'flow.blocks must be a non-empty array' };
    }
    if (flowObj.blocks.length > MAX_FLOW_BLOCKS) {
      return { ok: false, error: `flow.blocks exceeds maximum of ${MAX_FLOW_BLOCKS}` };
    }
    if (!Array.isArray(flowObj.wires)) {
      return { ok: false, error: 'flow.wires must be an array' };
    }
    if (flowObj.wires.length > MAX_FLOW_WIRES) {
      return { ok: false, error: `flow.wires exceeds maximum of ${MAX_FLOW_WIRES}` };
    }

    const idMap = new Map<string, string>();
    const blockById = new Map<string, AiFlowBlockDto>();
    const validatedBlocks: AiFlowBlockDto[] = [];

    for (let i = 0; i < flowObj.blocks.length; i++) {
      const raw = flowObj.blocks[i];
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return { ok: false, error: `flow.blocks[${i}] must be an object` };
      }
      const b = raw as Record<string, unknown>;
      const rawId = typeof b.id === 'string' ? b.id.trim() : '';
      if (!rawId) {
        return { ok: false, error: `flow.blocks[${i}].id must be a non-empty string` };
      }
      if (idMap.has(rawId)) {
        return { ok: false, error: `Duplicate block id "${rawId}"` };
      }
      const kind = typeof b.kind === 'string' ? b.kind.trim() : '';
      if (!(kind in FLOW_BLOCK_SPECS)) {
        return { ok: false, error: `flow.blocks[${i}].kind "${kind}" is not a valid block kind` };
      }

      const freshId = `b_${randomUUID().slice(0, 6)}`;
      idMap.set(rawId, freshId);

      const x = typeof b.x === 'number' && Number.isFinite(b.x) ? Math.round(b.x / 16) * 16 : 96 + i * 288;
      const y = typeof b.y === 'number' && Number.isFinite(b.y) ? Math.round(b.y / 16) * 16 : 96;
      const a = b.a === undefined || b.a === null ? '' : String(b.a);
      const bVal = b.b === undefined || b.b === null ? '' : String(b.b);

      const block: AiFlowBlockDto = { id: freshId, kind, x, y, a, b: bVal };
      blockById.set(freshId, block);
      validatedBlocks.push(block);
    }

    const validatedWires: AiFlowWireDto[] = [];
    const wireKeys = new Set<string>();

    for (let i = 0; i < flowObj.wires.length; i++) {
      const raw = flowObj.wires[i];
      if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return { ok: false, error: `flow.wires[${i}] must be an object` };
      }
      const w = raw as Record<string, unknown>;
      const rawFrom = typeof w.from === 'string' ? w.from.trim() : '';
      const rawTo = typeof w.to === 'string' ? w.to.trim() : '';
      const mappedFrom = idMap.get(rawFrom);
      const mappedTo = idMap.get(rawTo);
      if (!mappedFrom) {
        return { ok: false, error: `flow.wires[${i}].from "${rawFrom}" does not reference any block` };
      }
      if (!mappedTo) {
        return { ok: false, error: `flow.wires[${i}].to "${rawTo}" does not reference any block` };
      }
      if (mappedFrom === mappedTo) {
        return { ok: false, error: `flow.wires[${i}] cannot connect a block to itself` };
      }
      const sourceBlock = blockById.get(mappedFrom)!;
      const maxPorts = FLOW_BLOCK_SPECS[sourceBlock.kind].outs;
      const port = typeof w.port === 'number' && Number.isInteger(w.port) ? w.port : 0;
      if (port < 0 || port >= maxPorts) {
        return {
          ok: false,
          error: `flow.wires[${i}].port ${port} is out of range for "${sourceBlock.kind}" (0..${maxPorts - 1})`,
        };
      }

      const key = `${mappedFrom}:${port}:${mappedTo}`;
      if (wireKeys.has(key)) continue;
      wireKeys.add(key);
      validatedWires.push({ from: mappedFrom, port, to: mappedTo });
    }

    const flow: AiFlowGraphDto = {
      blocks: validatedBlocks,
      wires: validatedWires,
    };

    return {
      ok: true,
      response: {
        summary,
        flow,
        model: this.model,
      },
    };
  }
}
