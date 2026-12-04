import type { Node } from './node';
import type { NodeStyle } from './style';
import { createNode } from './tree';

type NewId = (type: string) => string;

export interface BlockDefinition {
  id: string;
  name: string;
  description: string;
  /** Builds a fresh subtree; every node id comes from `newId`. */
  build: (newId: NewId) => Node;
}

/** A registry component with props/style overrides and children. */
function make(
  newId: NewId,
  type: string,
  opts: { props?: Record<string, unknown>; style?: NodeStyle; children?: Node[] } = {},
): Node {
  const node = createNode(type, newId(type));
  return {
    ...node,
    props: { ...node.props, ...opts.props },
    style: { ...node.style, ...opts.style },
    children: opts.children ?? [],
  };
}

export const blocks: readonly BlockDefinition[] = [
  {
    id: 'hero',
    name: 'Hero',
    description: 'Big headline, subtitle and a call-to-action',
    build: (id) =>
      make(id, 'View', {
        style: { padding: 32, gap: 12, alignItems: 'center', backgroundColor: '#fff7ed' },
        children: [
          make(id, 'Text', {
            props: { text: 'Build something great' },
            style: { fontSize: 30, fontWeight: 'bold', textAlign: 'center', color: '#431407' },
          }),
          make(id, 'Text', {
            props: { text: 'A short line that explains what your app does.' },
            style: { fontSize: 16, textAlign: 'center', color: '#78716c' },
          }),
          make(id, 'Button', { props: { title: 'Get started', color: '#ea580c' } }),
        ],
      }),
  },
  {
    id: 'card',
    name: 'Card',
    description: 'Rounded card with a title, text and a button',
    build: (id) =>
      make(id, 'View', {
        style: { padding: 20, gap: 8, borderRadius: 16, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e7e5e4' },
        children: [
          make(id, 'Text', { props: { text: 'Card title' }, style: { fontSize: 20, fontWeight: 'bold' } }),
          make(id, 'Text', {
            props: { text: 'Supporting text goes here.' },
            style: { fontSize: 14, color: '#78716c' },
          }),
          make(id, 'Button', { props: { title: 'Learn more' } }),
        ],
      }),
  },
  {
    id: 'button-row',
    name: 'Button row',
    description: 'Two buttons side by side',
    build: (id) =>
      make(id, 'View', {
        style: { flexDirection: 'row', gap: 12, justifyContent: 'center', padding: 16 },
        children: [make(id, 'Button', { props: { title: 'Cancel', color: '#78716c' } }), make(id, 'Button', { props: { title: 'Confirm' } })],
      }),
  },
  {
    id: 'section',
    name: 'Section',
    description: 'Heading with a paragraph underneath',
    build: (id) =>
      make(id, 'View', {
        style: { padding: 20, gap: 6 },
        children: [
          make(id, 'Text', { props: { text: 'Section heading' }, style: { fontSize: 22, fontWeight: 'bold' } }),
          make(id, 'Text', {
            props: { text: 'Write a few lines about this section.' },
            style: { fontSize: 15, lineHeight: 22, color: '#57534e' },
          }),
        ],
      }),
  },
  {
    id: 'banner',
    name: 'Banner',
    description: 'Highlighted message strip',
    build: (id) =>
      make(id, 'View', {
        style: { padding: 14, backgroundColor: '#ea580c', borderRadius: 12 },
        children: [
          make(id, 'Text', {
            props: { text: 'Announcement: something new is here!' },
            style: { fontSize: 15, fontWeight: 'bold', color: '#ffffff', textAlign: 'center' },
          }),
        ],
      }),
  },
];
