import { z } from 'zod';
import { defineComponent } from './define';

export const Button = defineComponent({
  type: 'Button',
  label: 'Button',
  propsSchema: z
    .object({
      title: z.string().min(1),
      color: z.string().optional(),
      disabled: z.boolean().optional(),
      navigateTo: z.string().min(1).optional(),
    })
    .strict(),
  defaultProps: { title: 'Button' },
  defaultStyle: {},
  acceptsChildren: true,
  fields: [
    { kind: 'text', key: 'title', label: 'Title' },
    { kind: 'color', key: 'color', label: 'Color' },
    { kind: 'boolean', key: 'disabled', label: 'Disabled' },
  ],
});
