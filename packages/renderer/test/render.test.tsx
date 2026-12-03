import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { sampleProject, type Node } from '@dhoop/schema';
import { NodeRenderer } from '../src';

const html = (node: Node): string => renderToStaticMarkup(<NodeRenderer node={node} />);
const leaf = (type: string, props: Record<string, unknown>): Node => ({
  id: 'n1',
  type,
  props,
  style: {},
  children: [],
});

describe('NodeRenderer', () => {
  it('renders the sample screen', () => {
    const root = sampleProject.screens[0]?.root;
    if (!root) throw new Error('sample has no screen');
    const out = html(root);
    expect(out).toContain('Welcome to Dhoop');
    expect(out).toContain('Built from a JSON tree.');
    expect(out).toContain('Get started');
  });

  it('shows a placeholder for unknown types instead of crashing', () => {
    expect(html(leaf('Marquee', {}))).toContain('Unknown component type &quot;Marquee&quot;');
  });

  it('shows a placeholder for invalid props', () => {
    expect(html(leaf('Button', { title: '' }))).toContain('Invalid props for Button');
  });

  it('keeps rendering siblings of a bad node', () => {
    const parent: Node = {
      id: 'p',
      type: 'View',
      props: {},
      style: {},
      children: [leaf('Nope', {}), { ...leaf('Text', { text: 'still here' }), id: 'n2' }],
    };
    const out = html(parent);
    expect(out).toContain('Unknown component type');
    expect(out).toContain('still here');
  });
});
