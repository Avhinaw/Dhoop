import { ViewComponent } from '@dhoop/schema';
import { defineCodegen } from '../define';

export const viewCodegen = defineCodegen(ViewComponent, ['View'], ({ styleAttrs, children }) => ({
  tag: 'View',
  attrs: styleAttrs,
  children,
}));
