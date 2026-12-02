import { z } from 'zod';
import { defineComponent } from './define';

export const View = defineComponent({
  type: 'View',
  label: 'View',
  propsSchema: z.object({}).strict(),
  defaultProps: {},
  defaultStyle: { flexDirection: 'column' },
  acceptsChildren: true,
  fields: [],
});
