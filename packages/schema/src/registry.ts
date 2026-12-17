import type { ComponentCategory, ComponentDefinition } from './components/define';
import { Button } from './components/button';
import { Text } from './components/text';
import { View } from './components/view';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  Switch,
  TextInput,
} from './components/native';
import {
  Avatar,
  Badge,
  BottomSheet,
  Card,
  Carousel,
  Checkbox,
  Divider,
  Icon,
  LinearGradient,
  ProgressBar,
  Repeater,
  Select,
  Tabs,
} from './components/modern';
import {
  Audio,
  Chart,
  MapView,
  Video,
  WebView,
} from './components/widgets';

// To add a component: create its module in ./components and add it here.
const components: ComponentDefinition[] = [
  View,
  Text,
  Button,
  TextInput,
  Image,
  ScrollView,
  Pressable,
  Switch,
  FlatList,
  SectionList,
  Alert,
  ActivityIndicator,
  Modal,
  LinearGradient,
  Card,
  Badge,
  Avatar,
  Divider,
  ProgressBar,
  Icon,
  Repeater,
  Tabs,
  BottomSheet,
  Carousel,
  Checkbox,
  Select,
  MapView,
  Chart,
  Video,
  Audio,
  WebView,
];

const categoryByType: Record<string, ComponentCategory> = {
  View: 'Basic', Text: 'Basic', Button: 'Basic',
  TextInput: 'Form', Switch: 'Form',
  ScrollView: 'Layout', FlatList: 'Layout', SectionList: 'Layout',
  Image: 'Media',
  Pressable: 'Advanced', Alert: 'Advanced', ActivityIndicator: 'Advanced', Modal: 'Advanced',
};

const descriptionByType: Record<string, string> = {
  View: 'A flexible container for arranging other components.',
  Text: 'Headings, labels, and paragraphs.',
  Button: 'A native pressable action control.',
  TextInput: 'A text field for user input.',
  Image: 'An image loaded from a URI.',
  ScrollView: 'A scrollable container for nested content.',
  Pressable: 'A touchable container for custom interactions.',
  Switch: 'A boolean toggle control.',
  FlatList: 'A performant list of data items.',
  SectionList: 'A list grouped into sections.',
  Alert: 'An inline alert or message card.',
  ActivityIndicator: 'A loading progress indicator.',
  Modal: 'A modal surface containing nested content.',
};

const byType = new Map<string, ComponentDefinition>();
for (const def of components) {
  if (byType.has(def.type)) throw new Error(`Duplicate component type: ${def.type}`);
  byType.set(def.type, def);
}

export function getComponent(type: string): ComponentDefinition | undefined {
  return byType.get(type);
}

export function listComponents(): readonly ComponentDefinition[] {
  return components.map((component) => ({
    ...component,
    category: component.category ?? categoryByType[component.type] ?? 'Basic',
    description: component.description ?? descriptionByType[component.type] ?? component.label,
    platformSupport: component.platformSupport ?? ['android', 'ios', 'web'],
  }));
}
