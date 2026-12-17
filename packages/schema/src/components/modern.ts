import { z } from 'zod';
import { defineComponent } from './define';

export const LinearGradient = defineComponent({
  type: 'LinearGradient',
  label: 'Gradient',
  category: 'Layout',
  description: 'A container with a smooth multi-directional linear gradient background.',
  propsSchema: z
    .object({
      startColor: z.string().min(1),
      endColor: z.string().min(1),
      direction: z.enum(['vertical', 'horizontal', 'diagonal', 'diagonalReverse']),
    })
    .strict(),
  defaultProps: {
    startColor: '#6d4aff',
    endColor: '#ec4899',
    direction: 'diagonal',
  },
  defaultStyle: {
    padding: 20,
    borderRadius: 16,
    gap: 8,
  },
  acceptsChildren: true,
  fields: [
    { kind: 'color', key: 'startColor', label: 'Start color' },
    { kind: 'color', key: 'endColor', label: 'End color' },
    {
      kind: 'select',
      key: 'direction',
      label: 'Direction',
      options: ['vertical', 'horizontal', 'diagonal', 'diagonalReverse'],
    },
  ],
});

export const Card = defineComponent({
  type: 'Card',
  label: 'Card',
  category: 'Layout',
  description: 'An elevated rounded surface for grouping modern app content.',
  propsSchema: z
    .object({
      elevated: z.boolean().optional(),
    })
    .strict(),
  defaultProps: {
    elevated: true,
  },
  defaultStyle: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e7e5e4',
    gap: 8,
  },
  acceptsChildren: true,
  fields: [{ kind: 'boolean', key: 'elevated', label: 'Elevated shadow' }],
});

export const Badge = defineComponent({
  type: 'Badge',
  label: 'Badge',
  category: 'Basic',
  description: 'A compact status pill for tags, labels, and counts.',
  propsSchema: z
    .object({
      text: z.string().min(1),
      variant: z.enum(['primary', 'success', 'warning', 'danger', 'neutral']),
    })
    .strict(),
  defaultProps: {
    text: 'New',
    variant: 'primary',
  },
  defaultStyle: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'text', label: 'Label' },
    {
      kind: 'select',
      key: 'variant',
      label: 'Variant',
      options: ['primary', 'success', 'warning', 'danger', 'neutral'],
    },
  ],
});

export const Avatar = defineComponent({
  type: 'Avatar',
  label: 'Avatar',
  category: 'Media',
  description: 'A circular user profile image with initials fallback.',
  propsSchema: z
    .object({
      source: z.string().optional(),
      initials: z.string().max(4),
      size: z.number().min(20).max(160),
      backgroundColor: z.string().optional(),
    })
    .strict(),
  defaultProps: {
    initials: 'JD',
    size: 44,
    backgroundColor: '#6d4aff',
  },
  defaultStyle: {},
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'source', label: 'Image URL' },
    { kind: 'text', key: 'initials', label: 'Initials' },
    { kind: 'number', key: 'size', label: 'Size' },
    { kind: 'color', key: 'backgroundColor', label: 'Fallback color' },
  ],
});

export const Divider = defineComponent({
  type: 'Divider',
  label: 'Divider',
  category: 'Layout',
  description: 'A clean horizontal separator line between sections.',
  propsSchema: z
    .object({
      color: z.string().min(1),
      thickness: z.number().min(1).max(12),
    })
    .strict(),
  defaultProps: {
    color: '#e7e5e4',
    thickness: 1,
  },
  defaultStyle: {
    marginVertical: 8,
  },
  acceptsChildren: false,
  fields: [
    { kind: 'color', key: 'color', label: 'Line color' },
    { kind: 'number', key: 'thickness', label: 'Thickness' },
  ],
});

export const ProgressBar = defineComponent({
  type: 'ProgressBar',
  label: 'Progress bar',
  category: 'Advanced',
  description: 'A horizontal progress indicator for goals, uploads, or steps.',
  propsSchema: z
    .object({
      progress: z.number().min(0).max(100),
      color: z.string().min(1),
      trackColor: z.string().min(1),
      height: z.number().min(4).max(32),
    })
    .strict(),
  defaultProps: {
    progress: 65,
    color: '#6d4aff',
    trackColor: '#e7e5e4',
    height: 8,
  },
  defaultStyle: {
    width: '100%',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'number', key: 'progress', label: 'Progress (%)' },
    { kind: 'color', key: 'color', label: 'Fill color' },
    { kind: 'color', key: 'trackColor', label: 'Track color' },
    { kind: 'number', key: 'height', label: 'Height' },
  ],
});

export const Icon = defineComponent({
  type: 'Icon',
  label: 'Icon',
  category: 'Media',
  description: 'A crisp vector icon for navigation, actions, and cards.',
  propsSchema: z
    .object({
      name: z.enum([
        'sparkles',
        'home',
        'search',
        'heart',
        'star',
        'cart',
        'user',
        'bell',
        'settings',
        'check',
        'plus',
        'arrow-right',
        'comment',
        'bookmark',
        'share',
        'camera',
        'play',
        'pause',
        'more-horizontal',
        'chevron-left',
        'close',
        'lock',
        'edit',
        'trash',
      ]),
      size: z.number().min(12).max(96),
      color: z.string().min(1),
      activeColor: z.string().min(1).optional(),
      activeVariableId: z.string().min(1).optional(),
      navigateTo: z.string().min(1).optional(),
    })
    .strict(),
  defaultProps: {
    name: 'sparkles',
    size: 24,
    color: '#6d4aff',
  },
  defaultStyle: {
    alignSelf: 'flex-start',
  },
  acceptsChildren: false,
  fields: [
    {
      kind: 'select',
      key: 'name',
      label: 'Icon',
      options: [
        'sparkles',
        'home',
        'search',
        'heart',
        'star',
        'cart',
        'user',
        'bell',
        'settings',
        'check',
        'plus',
        'arrow-right',
        'comment',
        'bookmark',
        'share',
        'camera',
        'play',
        'pause',
        'more-horizontal',
        'chevron-left',
        'close',
        'lock',
        'edit',
        'trash',
      ],
    },
    { kind: 'number', key: 'size', label: 'Size' },
    { kind: 'color', key: 'color', label: 'Color' },
    { kind: 'color', key: 'activeColor', label: 'Active color' },
    { kind: 'text', key: 'activeVariableId', label: 'Active variable ID' },
  ],
});

export const Repeater = defineComponent({
  type: 'Repeater',
  label: 'Repeater',
  category: 'Layout',
  description: 'Repeats its child template for each item in an API response array.',
  propsSchema: z
    .object({
      requestId: z.string().optional(),
      path: z.string().optional(),
      emptyText: z.string().optional(),
    })
    .strict(),
  defaultProps: {
    path: '$',
    emptyText: 'No items yet',
  },
  defaultStyle: {
    gap: 10,
  },
  acceptsChildren: true,
  fields: [
    { kind: 'text', key: 'requestId', label: 'API request ID' },
    { kind: 'text', key: 'path', label: 'Array JSON path' },
    { kind: 'text', key: 'emptyText', label: 'Empty state text' },
  ],
});

export const Tabs = defineComponent({
  type: 'Tabs',
  label: 'Tabs',
  category: 'Layout',
  description: 'Segmented horizontal tab bar for switching views or filters.',
  propsSchema: z
    .object({
      tabs: z.string().min(1),
      activeIndex: z.number().int().min(0),
      accentColor: z.string().min(1),
    })
    .strict(),
  defaultProps: {
    tabs: 'Posts, Reels, Tagged',
    activeIndex: 0,
    accentColor: '#6d4aff',
  },
  defaultStyle: {
    width: '100%',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'tabs', label: 'Tabs (comma-separated)' },
    { kind: 'number', key: 'activeIndex', label: 'Active index' },
    { kind: 'color', key: 'accentColor', label: 'Active color' },
  ],
});

export const BottomSheet = defineComponent({
  type: 'BottomSheet',
  label: 'Bottom sheet',
  category: 'Layout',
  description: 'A bottom-docked drawer surface for menus, comments, or filters.',
  propsSchema: z
    .object({
      title: z.string(),
      visible: z.boolean(),
    })
    .strict(),
  defaultProps: {
    title: 'Options',
    visible: true,
  },
  defaultStyle: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  acceptsChildren: true,
  fields: [
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'boolean', key: 'visible', label: 'Visible' },
  ],
});

export const Carousel = defineComponent({
  type: 'Carousel',
  label: 'Carousel',
  category: 'Media',
  description: 'Horizontal swipeable container for stories, photos, or cards.',
  propsSchema: z
    .object({
      showsIndicators: z.boolean(),
      itemWidth: z.number().min(80).max(400),
    })
    .strict(),
  defaultProps: {
    showsIndicators: true,
    itemWidth: 260,
  },
  defaultStyle: {
    gap: 12,
  },
  acceptsChildren: true,
  fields: [
    { kind: 'boolean', key: 'showsIndicators', label: 'Show indicators' },
    { kind: 'number', key: 'itemWidth', label: 'Item width' },
  ],
});

export const Checkbox = defineComponent({
  type: 'Checkbox',
  label: 'Checkbox',
  category: 'Form',
  description: 'A checkable box with a label for tasks, terms, or filters.',
  propsSchema: z
    .object({
      label: z.string(),
      checked: z.boolean(),
      color: z.string().min(1),
    })
    .strict(),
  defaultProps: {
    label: 'Accept terms',
    checked: false,
    color: '#6d4aff',
  },
  defaultStyle: {},
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'label', label: 'Label' },
    { kind: 'boolean', key: 'checked', label: 'Checked' },
    { kind: 'color', key: 'color', label: 'Accent color' },
  ],
});

export const Select = defineComponent({
  type: 'Select',
  label: 'Select',
  category: 'Form',
  description: 'A dropdown selector for picking one option from a list.',
  propsSchema: z
    .object({
      placeholder: z.string(),
      options: z.string().min(1),
      selected: z.string().optional(),
    })
    .strict(),
  defaultProps: {
    placeholder: 'Choose an option',
    options: 'Public, Friends Only, Private',
    selected: 'Public',
  },
  defaultStyle: {
    width: '100%',
  },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'placeholder', label: 'Placeholder' },
    { kind: 'text', key: 'options', label: 'Options (comma-separated)' },
    { kind: 'text', key: 'selected', label: 'Selected value' },
  ],
});
