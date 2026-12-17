import { z } from 'zod';
import { defineComponent } from './define';

export const Image = defineComponent({
  type: 'Image',
  label: 'Image',
  propsSchema: z.object({
    source: z.string().optional(),
    accessibilityLabel: z.string().optional(),
    resizeMode: z.enum(['cover', 'contain', 'stretch', 'center']).optional(),
    navigateTo: z.string().min(1).optional(),
  }).strict(),
  defaultProps: {},
  defaultStyle: { width: 160, height: 100 },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'source', label: 'Image URL' },
    { kind: 'text', key: 'accessibilityLabel', label: 'Accessibility label' },
    { kind: 'select', key: 'resizeMode', label: 'Resize mode', options: ['cover', 'contain', 'stretch', 'center'] },
  ],
});

export const TextInput = defineComponent({
  type: 'TextInput',
  label: 'Text input',
  propsSchema: z.object({
    placeholder: z.string().optional(),
    defaultValue: z.string().optional(),
    multiline: z.boolean().optional(),
    secureTextEntry: z.boolean().optional(),
    required: z.boolean().optional(),
    minLength: z.number().int().min(0).optional(),
    pattern: z.string().optional(),
  }).strict(),
  defaultProps: { placeholder: 'Enter text' },
  defaultStyle: {
    height: 40,
    padding: 10,
    borderWidth: 1,
    borderColor: '#d6d3d1',
    borderRadius: 8,
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'placeholder', label: 'Placeholder' },
    { kind: 'boolean', key: 'multiline', label: 'Multiline' },
    { kind: 'boolean', key: 'secureTextEntry', label: 'Secure text' },
    { kind: 'boolean', key: 'required', label: 'Required' },
    { kind: 'number', key: 'minLength', label: 'Min length' },
    { kind: 'text', key: 'pattern', label: 'Regex pattern' },
  ],
});

export const ScrollView = defineComponent({
  type: 'ScrollView',
  label: 'ScrollView',
  propsSchema: z.object({ horizontal: z.boolean().optional(), showsIndicators: z.boolean().optional() }).strict(),
  defaultProps: { showsIndicators: true },
  defaultStyle: { flexDirection: 'column', gap: 8 },
  acceptsChildren: true,
  fields: [
    { kind: 'boolean', key: 'horizontal', label: 'Horizontal' },
    { kind: 'boolean', key: 'showsIndicators', label: 'Show indicators' },
  ],
});

export const Pressable = defineComponent({
  type: 'Pressable',
  label: 'Pressable',
  propsSchema: z.object({ title: z.string(), disabled: z.boolean().optional(), navigateTo: z.string().min(1).optional() }).strict(),
  defaultProps: { title: 'Press me' },
  defaultStyle: { padding: 12, backgroundColor: '#f5f5f4', borderRadius: 8 },
  acceptsChildren: true,
  fields: [
    { kind: 'text', key: 'title', label: 'Label' },
    { kind: 'boolean', key: 'disabled', label: 'Disabled' },
  ],
});

export const Switch = defineComponent({
  type: 'Switch',
  label: 'Switch',
  propsSchema: z.object({ value: z.boolean(), label: z.string(), disabled: z.boolean().optional() }).strict(),
  defaultProps: { value: false, label: 'Toggle' },
  defaultStyle: {},
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'label', label: 'Label' },
    { kind: 'boolean', key: 'value', label: 'On' },
    { kind: 'boolean', key: 'disabled', label: 'Disabled' },
  ],
});

export const FlatList = defineComponent({
  type: 'FlatList',
  label: 'FlatList',
  propsSchema: z.object({ items: z.string() }).strict(),
  defaultProps: { items: 'First item\nSecond item\nThird item' },
  defaultStyle: { gap: 8 },
  acceptsChildren: false,
  fields: [{ kind: 'multiline', key: 'items', label: 'Items (one per line)' }],
});

export const SectionList = defineComponent({
  type: 'SectionList',
  label: 'SectionList',
  propsSchema: z.object({ sections: z.string() }).strict(),
  defaultProps: { sections: 'Fruits: Apple, Orange\nVegetables: Carrot, Peas' },
  defaultStyle: { gap: 12 },
  acceptsChildren: false,
  fields: [{ kind: 'multiline', key: 'sections', label: 'Sections (Title: item, item)' }],
});

export interface ListSection {
  title: string;
  data: string[];
}

export function parseSections(input: string): ListSection[] {
  return input
    .split(/\r?\n/)
    .map((line) => {
      const separator = line.indexOf(':');
      if (separator < 0) return { title: line.trim(), data: [] };
      return {
        title: line.slice(0, separator).trim(),
        data: line
          .slice(separator + 1)
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      };
    })
    .filter((section) => section.title.length > 0);
}

export const Alert = defineComponent({
  type: 'Alert',
  label: 'Alert',
  propsSchema: z
    .object({
      title: z.string(),
      message: z.string(),
      severity: z.enum(['info', 'success', 'warning', 'error']),
    })
    .strict(),
  defaultProps: { title: 'Notice', message: 'Your message goes here.', severity: 'info' },
  defaultStyle: {},
  acceptsChildren: true,
  fields: [
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'text', key: 'message', label: 'Message' },
    { kind: 'select', key: 'severity', label: 'Severity', options: ['info', 'success', 'warning', 'error'] },
  ],
});

export const ActivityIndicator = defineComponent({
  type: 'ActivityIndicator',
  label: 'ActivityIndicator',
  propsSchema: z
    .object({
      animating: z.boolean(),
      size: z.enum(['small', 'large']),
      color: z.string().optional(),
    })
    .strict(),
  defaultProps: { animating: true, size: 'large' },
  defaultStyle: { width: 40, height: 40 },
  acceptsChildren: false,
  fields: [
    { kind: 'boolean', key: 'animating', label: 'Animating' },
    { kind: 'select', key: 'size', label: 'Size', options: ['small', 'large'] },
    { kind: 'color', key: 'color', label: 'Color' },
  ],
});

export const Modal = defineComponent({
  type: 'Modal',
  label: 'Modal',
  propsSchema: z.object({ visible: z.boolean(), title: z.string() }).strict(),
  defaultProps: { visible: true, title: 'Modal title' },
  defaultStyle: { padding: 16, backgroundColor: '#ffffff', borderRadius: 12 },
  acceptsChildren: true,
  fields: [
    { kind: 'boolean', key: 'visible', label: 'Visible' },
    { kind: 'text', key: 'title', label: 'Title' },
  ],
});
