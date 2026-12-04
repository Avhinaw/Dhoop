import { Box, MousePointerClick, Square, Type, type LucideIcon } from 'lucide-react';

interface ComponentMeta {
  label: string;
  hint: string;
  icon: LucideIcon;
}

/** Friendly names and icons for the palette. Unlisted components fall back to their registry label. */
const meta: Record<string, ComponentMeta> = {
  View: { label: 'Container', hint: 'Holds and arranges other elements', icon: Square },
  Text: { label: 'Text', hint: 'Headings and paragraphs', icon: Type },
  Button: { label: 'Button', hint: 'Something to tap', icon: MousePointerClick },
};

export function metaFor(type: string, registryLabel: string = type): ComponentMeta {
  return meta[type] ?? { label: registryLabel, hint: '', icon: Box };
}
