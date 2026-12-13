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
  {
    id: 'header',
    name: 'Header',
    description: 'Brand title with a profile action',
    build: (id) =>
      make(id, 'View', {
        style: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderWidth: 1,
          borderColor: '#e7e5e4',
          backgroundColor: '#ffffff',
        },
        children: [
          make(id, 'Text', { props: { text: 'Your App' }, style: { fontSize: 20, fontWeight: 'bold' } }),
          make(id, 'Button', { props: { title: 'Profile' } }),
        ],
      }),
  },
  {
    id: 'footer',
    name: 'Footer',
    description: 'Copyright and support links',
    build: (id) =>
      make(id, 'View', {
        style: {
          alignItems: 'center',
          gap: 8,
          padding: 20,
          borderWidth: 1,
          borderColor: '#e7e5e4',
          backgroundColor: '#ffffff',
        },
        children: [
          make(id, 'Text', { props: { text: 'Copyright 2025 Your Company' }, style: { fontSize: 12, color: '#78716c' } }),
          make(id, 'View', {
            style: { flexDirection: 'row', gap: 16 },
            children: [
              make(id, 'Pressable', { props: { title: 'Help' } }),
              make(id, 'Pressable', { props: { title: 'Privacy' } }),
              make(id, 'Pressable', { props: { title: 'Terms' } }),
            ],
          }),
        ],
      }),
  },
  {
    id: 'top-navigation',
    name: 'Top navigation',
    description: 'Horizontal links for app sections',
    build: (id) =>
      make(id, 'View', {
        style: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: 12,
          borderWidth: 1,
          borderColor: '#e7e5e4',
          backgroundColor: '#ffffff',
        },
        children: [
          make(id, 'Pressable', { props: { title: 'Home' } }),
          make(id, 'Pressable', { props: { title: 'Explore' } }),
          make(id, 'Pressable', { props: { title: 'Profile' } }),
        ],
      }),
  },
  {
    id: 'bottom-tabs',
    name: 'Bottom tab navigation',
    description: 'Four-column bottom navigation bar',
    build: (id) =>
      make(id, 'View', {
        style: {
          flexDirection: 'row',
          justifyContent: 'space-around',
          paddingVertical: 8,
          borderWidth: 1,
          borderColor: '#e7e5e4',
          backgroundColor: '#ffffff',
        },
        children: ['Home', 'Search', 'Saved', 'Profile'].map((title) =>
          make(id, 'Pressable', {
            props: { title },
            style: { flex: 1, alignItems: 'center', paddingVertical: 8 },
          }),
        ),
      }),
  },
  {
    id: 'drawer-navigation',
    name: 'Drawer navigation',
    description: 'Vertical menu links for a side drawer',
    build: (id) =>
      make(id, 'View', {
        style: {
          width: 280,
          gap: 16,
          padding: 20,
          backgroundColor: '#ffffff',
          borderWidth: 1,
          borderColor: '#e7e5e4',
        },
        children: [
          make(id, 'Text', { props: { text: 'Your App' }, style: { fontSize: 22, fontWeight: 'bold' } }),
          ...['Home', 'Explore', 'Messages', 'Settings'].map((title) =>
            make(id, 'Pressable', {
              props: { title },
              style: { paddingVertical: 8 },
            }),
          ),
        ],
      }),
  },
  {
    id: 'search-header',
    name: 'Search header',
    description: 'Search prompt with a search action',
    build: (id) =>
      make(id, 'View', {
        style: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          padding: 12,
          borderWidth: 1,
          borderColor: '#e7e5e4',
          backgroundColor: '#ffffff',
        },
        children: [
          make(id, 'Text', {
            props: { text: 'Search for anything' },
            style: { flex: 1, color: '#78716c' },
          }),
          make(id, 'Button', { props: { title: 'Search' } }),
        ],
      }),
  },
  {
    id: 'gradient-hero',
    name: 'Gradient hero',
    description: 'Vibrant gradient banner with headline and CTA',
    build: (id) =>
      make(id, 'LinearGradient', {
        props: { startColor: '#6d4aff', endColor: '#ec4899', direction: 'diagonal' },
        style: { padding: 24, borderRadius: 20, gap: 10 },
        children: [
          make(id, 'Badge', { props: { text: 'Featured', variant: 'neutral' } }),
          make(id, 'Text', {
            props: { text: 'Build modern apps faster' },
            style: { fontSize: 22, fontWeight: 'bold', color: '#ffffff' },
          }),
          make(id, 'Text', {
            props: { text: 'Start with gradients, cards, and ready-made blocks.' },
            style: { fontSize: 14, color: '#f5f3ff' },
          }),
          make(id, 'Button', { props: { title: 'Get Started', color: '#111827' } }),
        ],
      }),
  },
  {
    id: 'profile-card',
    name: 'Profile card',
    description: 'Modern card with avatar, name, badge, and progress',
    build: (id) =>
      make(id, 'Card', {
        props: { elevated: true },
        children: [
          make(id, 'View', {
            style: { flexDirection: 'row', alignItems: 'center', gap: 12 },
            children: [
              make(id, 'Avatar', { props: { initials: 'SR', size: 48, backgroundColor: '#6d4aff' } }),
              make(id, 'View', {
                style: { flex: 1, gap: 4 },
                children: [
                  make(id, 'Text', { props: { text: 'Sam Rivera' }, style: { fontSize: 16, fontWeight: 'bold' } }),
                  make(id, 'Badge', { props: { text: 'Pro Member', variant: 'success' } }),
                ],
              }),
              make(id, 'Icon', { props: { name: 'sparkles', size: 22, color: '#6d4aff' } }),
            ],
          }),
          make(id, 'Divider', { props: { color: '#e7e5e4', thickness: 1 } }),
          make(id, 'ProgressBar', { props: { progress: 78, color: '#6d4aff', trackColor: '#e7e5e4', height: 8 } }),
        ],
      }),
  },
];
