import type { ConditionalBehavior, LogicAction, Node, Screen } from '@dhoop/schema';
import { apiRequest } from './cloudApi';

export type AiMode = 'generate' | 'edit' | 'app';

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiGenerateRequest {
  prompt: string;
  mode?: AiMode;
  theme?: Record<string, unknown>;
  screenName?: string;
  screenIds?: string[];
  selectedNode?: Record<string, unknown>;
  selectedNodeId?: string;
  screenRoot?: Record<string, unknown>;
  variables?: Array<Record<string, unknown>>;
  apiRequests?: Array<Record<string, unknown>>;
  appContext?: string;
  parentNodeType?: string;
  history?: AiMessage[];
}

export interface AiPatchOperation {
  type: 'updateProps' | 'updateStyle' | 'addNode' | 'removeNode' | 'moveNode' | 'replaceNode' | 'updateLogic';
  targetId: string;
  patch?: Record<string, unknown>;
  node?: Node;
  index?: number;
  newParentId?: string;
  actions?: LogicAction[];
  conditionalBehaviors?: ConditionalBehavior[];
}

export interface AiGenerateResponse {
  mode: AiMode;
  summary: string;
  node?: Node;
  screens?: Screen[];
  operations?: AiPatchOperation[];
  model: string;
}

export interface AiStatusResponse {
  enabled: boolean;
  model: string;
}

export function getAiStatus(): Promise<AiStatusResponse> {
  return apiRequest<AiStatusResponse>('/ai/status');
}

export function generateAiUi(payload: AiGenerateRequest): Promise<AiGenerateResponse> {
  return apiRequest<AiGenerateResponse>('/ai/generate', {
    method: 'POST',
    body: payload,
  });
}
