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
  ],
});
