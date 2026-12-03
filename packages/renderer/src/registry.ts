import type { RendererEntry } from './define';
import { buttonRenderer } from './entries/button';
import { textRenderer } from './entries/text';
import { viewRenderer } from './entries/view';

// To add a component: create its entry in ./entries and add it here.
const entries: RendererEntry[] = [viewRenderer, textRenderer, buttonRenderer];

const byType = new Map(entries.map((e) => [e.type, e]));

export function getRenderer(type: string): RendererEntry | undefined {
  return byType.get(type);
}
