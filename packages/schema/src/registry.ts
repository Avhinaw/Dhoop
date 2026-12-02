import type { ComponentDefinition } from './components/define';
import { Button } from './components/button';
import { Text } from './components/text';
import { View } from './components/view';

// To add a component: create its module in ./components and add it here.
const components: ComponentDefinition[] = [View, Text, Button];

const byType = new Map<string, ComponentDefinition>();
for (const def of components) {
  if (byType.has(def.type)) throw new Error(`Duplicate component type: ${def.type}`);
  byType.set(def.type, def);
}

export function getComponent(type: string): ComponentDefinition | undefined {
  return byType.get(type);
}

export function listComponents(): readonly ComponentDefinition[] {
  return components;
}
