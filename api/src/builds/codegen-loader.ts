import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export interface GeneratedExpoProject {
  files: Record<string, string>;
  slug: string;
}

interface CodegenModule {
  generateExpoApp(project: unknown): string;
  generateExpoProject(project: unknown): GeneratedExpoProject;
}

const candidates = [
  path.join(__dirname, 'codegen.bundle.cjs'),
  path.resolve(process.cwd(), 'dist', 'builds', 'codegen.bundle.cjs'),
];
const bundlePath = candidates.find(existsSync);
if (!bundlePath) {
  throw new Error('Dhoop code generator bundle is missing; run the API build before starting the server.');
}

const requireFromApi = createRequire(__filename);
const codegen = requireFromApi(bundlePath) as CodegenModule;

export const generateExpoApp = codegen.generateExpoApp;
export const generateExpoProject = codegen.generateExpoProject;
