import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export interface SchemaPropertyField {
  kind: 'text' | 'multiline' | 'number' | 'boolean' | 'color' | 'select';
  key: string;
  label: string;
  options?: readonly string[];
}

export interface SchemaComponentDefinition {
  type: string;
  label: string;
  category?: string;
  description?: string;
  acceptsChildren: boolean;
  defaultProps: Record<string, unknown>;
  defaultStyle: Record<string, unknown>;
  fields: SchemaPropertyField[];
  propsSchema: {
    safeParse(data: unknown): { success: true; data: Record<string, unknown> } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } };
  };
}

export interface SchemaStyleField {
  key: string;
  label: string;
  group: string;
  kind: 'number' | 'size' | 'color' | 'select';
  options?: readonly string[];
}

export interface SchemaBlockDefinition {
  id: string;
  name: string;
  description: string;
  build: (newId: (type: string) => string) => Record<string, unknown>;
}

export interface SchemaRuntime {
  listComponents(): SchemaComponentDefinition[];
  getComponent(type: string): SchemaComponentDefinition | undefined;
  styleFields: readonly SchemaStyleField[];
  blocks?: readonly SchemaBlockDefinition[];
  nodeSchema: {
    safeParse(data: unknown): { success: true; data: Record<string, unknown> } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } };
  };
  logicActionSchema?: {
    safeParse(data: unknown): { success: true; data: Record<string, unknown> } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } };
  };
  conditionalBehaviorSchema?: {
    safeParse(data: unknown): { success: true; data: Record<string, unknown> } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } };
  };
}

let cachedRuntime: SchemaRuntime | null = null;

export function getSchemaRuntime(): SchemaRuntime {
  if (cachedRuntime) return cachedRuntime;

  const candidates = [
    path.join(__dirname, 'schema.bundle.cjs'),
    path.resolve(process.cwd(), 'dist', 'ai', 'schema.bundle.cjs'),
  ];
  const bundlePath = candidates.find(existsSync);
  if (!bundlePath) {
    throw new Error('Dhoop schema bundle is missing; run "pnpm run build:schema" before starting the server.');
  }

  const requireFromApi = createRequire(__filename);
  cachedRuntime = requireFromApi(bundlePath) as SchemaRuntime;
  return cachedRuntime;
}
