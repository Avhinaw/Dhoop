import {
  BarChart3,
  Box,
  CreditCard,
  Gauge,
  Globe,
  MapPin,
  Minus,
  MousePointerClick,
  Music,
  Palette,
  PlayCircle,
  Sparkles,
  Square,
  Tag,
  TextCursorInput,
  Type,
  UserCircle,
  type LucideIcon,
} from 'lucide-react';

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
  LinearGradient: { label: 'Gradient', hint: 'Smooth multi-color gradient container', icon: Palette },
  Card: { label: 'Card', hint: 'Elevated rounded card surface', icon: CreditCard },
  Badge: { label: 'Badge', hint: 'Compact status pill or tag', icon: Tag },
  Avatar: { label: 'Avatar', hint: 'Circular profile image or initials', icon: UserCircle },
  Divider: { label: 'Divider', hint: 'Horizontal section separator', icon: Minus },
  ProgressBar: { label: 'Progress bar', hint: 'Horizontal progress indicator', icon: Gauge },
  Icon: { label: 'Icon', hint: 'Crisp vector icon symbol', icon: Sparkles },
  MapView: { label: 'Map', hint: 'Interactive map with coordinates', icon: MapPin },
  Chart: { label: 'Chart', hint: 'Bar, line, or pie data chart', icon: BarChart3 },
  Video: { label: 'Video', hint: 'Video player with playback controls', icon: PlayCircle },
  Audio: { label: 'Audio', hint: 'Audio player with track info', icon: Music },
  WebView: { label: 'WebView', hint: 'Embedded external web page', icon: Globe },
};

export function metaFor(type: string, registryLabel: string = type): ComponentMeta {
  return meta[type] ?? { label: registryLabel, hint: '', icon: Box };
}
