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

export interface AiFlowElement {
  id: string;
  screenId: string;
  type: string;
  label: string;
}

export interface AiFlowBlock {
  id: string;
  kind: string;
  x: number;
  y: number;
  a: string;
  b: string;
}

export interface AiFlowWire {
  from: string;
  port: number;
  to: string;
}

export interface AiFlowGraph {
  blocks: AiFlowBlock[];
  wires: AiFlowWire[];
}

export interface AiFlowRequest {
  prompt: string;
  currentFlow?: AiFlowGraph;
  flowName?: string;
  screens?: Array<Record<string, unknown>>;
  elements?: AiFlowElement[];
  variables?: Array<Record<string, unknown>>;
  apiRequests?: Array<Record<string, unknown>>;
  history?: AiMessage[];
}

export interface AiFlowResponse {
  summary: string;
  flow: AiFlowGraph;
  model: string;
}

export function generateAiFlow(payload: AiFlowRequest): Promise<AiFlowResponse> {
  return apiRequest<AiFlowResponse>('/ai/flow', {
    method: 'POST',
    body: payload,
  });
}
