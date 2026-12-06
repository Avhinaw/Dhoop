import { Box, MousePointerClick, Square, Type, TextCursorInput, type LucideIcon } from 'lucide-react';

interface ComponentMeta {
  label: string;
  hint: string;
  icon: LucideIcon;
}

/** Friendly names and icons for the palette. Unlisted components fall back to their registry label. */
const meta: Record<string, ComponentMeta> = {
  View: { label: 'Container', hint: 'Holds and arranges other elements', icon: Square },
  Text: { label: 'Text', hint: 'Headings and paragraphs', icon: Type },
  TextInput: { label: 'Text input', hint: 'Collect a value for an API request', icon: TextCursorInput },
  Button: { label: 'Button', hint: 'Something to tap', icon: MousePointerClick },
  ScrollView: { label: 'ScrollView', hint: 'Scrollable container for nested elements', icon: Square },
  Pressable: { label: 'Pressable', hint: 'A touchable container with nested content', icon: MousePointerClick },
  Image: { label: 'Image', hint: 'An image from a URL', icon: Box },
  Switch: { label: 'Switch', hint: 'A toggle control', icon: Box },
  FlatList: { label: 'FlatList', hint: 'A scrollable list of editable text items', icon: Box },
  SectionList: { label: 'SectionList', hint: 'A scrollable list grouped by section', icon: Box },
  Alert: { label: 'Alert', hint: 'A visible, styled message card', icon: Box },
  ActivityIndicator: { label: 'ActivityIndicator', hint: 'A loading spinner', icon: Box },
  Modal: { label: 'Modal', hint: 'A modal preview with nested content', icon: Box },
};

export function metaFor(type: string, registryLabel: string = type): ComponentMeta {
  return meta[type] ?? { label: registryLabel, hint: '', icon: Box };
}
