import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getComponent, sampleProject, type Node } from '@dhoop/schema';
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

  it('applies dark colors to the screen root and default text', () => {
    const tree: Node = {
      id: 'dark-root',
      type: 'View',
      props: {},
      style: {},
      children: [leaf('Text', { text: 'Dark text' })],
    };
    const out = renderToStaticMarkup(<NodeRenderer node={tree} theme="dark" root />);
    expect(out).toContain('background-color:rgba(23,23,23,1.00)');
    expect(out).toContain('color:rgba(250,250,249,1.00)');
  });

  it('shows a placeholder for unknown types instead of crashing', () => {
    expect(html(leaf('Marquee', {}))).toContain('Unknown component type &quot;Marquee&quot;');
  });

  it('shows a placeholder for invalid props', () => {
    expect(html(leaf('Button', { title: '' }))).toContain('Invalid props for Button');
  });

  it('renders API-bound values and live text inputs from the runtime', () => {
    const text: Node = {
      ...leaf('Text', { text: 'Placeholder' }),
      bindings: { text: { requestId: 'profile', path: '$.user.name' } },
    };
    const input = leaf('TextInput', { placeholder: 'Name' });
    const runtime = {
      apiData: { profile: { user: { name: 'Ada' } } },
      inputValues: { n1: 'Grace' },
      onInputChange: () => {},
      onApiPress: () => {},
    };

    expect(renderToStaticMarkup(<NodeRenderer node={text} runtime={runtime} />)).toContain('Ada');
    expect(renderToStaticMarkup(<NodeRenderer node={input} runtime={runtime} />)).toContain('value="Grace"');
  });

  it('conditionally renders a node using API response data', () => {
    const text: Node = {
      ...leaf('Text', { text: 'Premium content' }),
      visibilityCondition: {
        requestId: 'profile',
        path: '$.premium',
        operator: 'equals',
        value: 'true',
      },
    };
    const runtime = {
      apiData: { profile: { premium: true } },
      inputValues: {},
      onInputChange: () => {},
      onApiPress: () => {},
    };

    expect(renderToStaticMarkup(<NodeRenderer node={text} runtime={runtime} />)).toContain('Premium content');
    expect(
      renderToStaticMarkup(<NodeRenderer node={text} runtime={{ ...runtime, apiData: { profile: { premium: false } } }} />),
    ).not.toContain('Premium content');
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

  it.each([
    'Image',
    'ScrollView',
    'Pressable',
    'Switch',
    'FlatList',
    'SectionList',
    'Alert',
    'ActivityIndicator',
    'Modal',
  ])('renders %s from the component registry', (type) => {
    const def = getComponent(type);
    if (!def) throw new Error(`Missing component ${type}`);
    const propsByType: Record<string, Record<string, unknown>> = {
      Image: {},
      ScrollView: { showsIndicators: true },
      Pressable: { title: 'Press me' },
      Switch: { value: false, label: 'Toggle' },
      FlatList: { items: 'First item\nSecond item' },
      SectionList: { sections: 'Fruits: Apple, Orange' },
      Alert: { title: 'Notice', message: 'A message', severity: 'info' },
      ActivityIndicator: { animating: true, size: 'large' },
      Modal: { visible: true, title: 'Modal title' },
    };
    const props = propsByType[type];
    if (!props) throw new Error(`Missing test props for ${type}`);
    expect(
      html({ id: type, type, props, style: def.defaultStyle, children: [] }),
    ).not.toContain('No renderer for');
  });
});

describe('editor mode', () => {
  const tree: Node = {
    id: 'root',
    type: 'View',
    props: {},
    style: {},
    children: [{ ...leaf('Text', { text: 'hello' }), id: 'greeting' }],
  };
  const render = (selectedId: string | null): string =>
    renderToStaticMarkup(<NodeRenderer node={tree} editor={{ selectedId }} />);

  it('wraps every node with a prefixed, layout-neutral id', () => {
    const out = render(null);
    expect(out).toContain('id="dhoop-node:root"');
    expect(out).toContain('id="dhoop-node:greeting"');
    expect(out).toContain('display:contents');
  });

  it('does not add wrappers or ids outside editor mode', () => {
    expect(html(tree)).not.toContain('dhoop-node');
  });

  it('outlines only the selected node', () => {
    expect(render('greeting')).toContain('outline');
    expect(render(null)).not.toContain('outline');
  });
});
