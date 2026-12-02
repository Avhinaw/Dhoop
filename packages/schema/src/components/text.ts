import { z } from 'zod';
import { defineComponent } from './define';

export const Text = defineComponent({
  type: 'Text',
  label: 'Text',
  propsSchema: z
    .object({
      text: z.string(),
      numberOfLines: z.number().int().positive().optional(),
    })
    .strict(),
  defaultProps: { text: 'Text' },
  defaultStyle: { fontSize: 16, color: '#111111' },
  acceptsChildren: false,
  fields: [
    { kind: 'text', key: 'text', label: 'Text' },
    { kind: 'number', key: 'numberOfLines', label: 'Max lines' },
  ],
});
