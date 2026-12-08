import { describe, expect, it } from 'vitest';
import { getComponent, sampleProject, type Node, type Project } from '@dhoop/schema';
import { generateExpoApp } from '../src';

const node = (over: Partial<Node> & Pick<Node, 'id' | 'type'>): Node => ({
  props: {},
  style: {},
  children: [],
  ...over,
});

const project = (...screens: Project['screens']): Project => ({
  schemaVersion: 1,
  name: 'Test',
  screens,
});

describe('generateExpoApp', () => {
  it('matches the snapshot for the sample project', async () => {
    await expect(generateExpoApp(sampleProject)).toMatchFileSnapshot('./__snapshots__/App.sample.tsx');
  });

  it('omits StyleSheet when no node has styles', () => {
    const out = generateExpoApp(
      project({ id: 's', name: 'Plain', root: node({ id: 'r', type: 'View' }) }),
    );
    expect(out).toContain("import { View } from 'react-native';");
    expect(out).not.toContain('StyleSheet');
  });

  it('escapes text and attribute values that are unsafe in JSX', () => {
    const out = generateExpoApp(
      project({
        id: 's',
        name: 'Esc',
        root: node({
          id: 'r',
          type: 'View',
          children: [
            node({ id: 't', type: 'Text', props: { text: 'a {b} <c> & d' } }),
            node({ id: 'b', type: 'Button', props: { title: `it's "ok"` } }),
          ],
        }),
      }),
    );
    expect(out).toContain("{'a {b} <c> & d'}");
    expect(out).toContain(">it's \"ok\"</Text>");
  });

  it('places generated button defaults before user styles', () => {
    const out = generateExpoApp(
      project({
        id: 'home',
        name: 'Home',
        root: node({
          id: 'root',
          type: 'View',
          children: [
            node({
              id: 'button',
              type: 'Button',
              props: { title: 'Save' },
              style: { width: 220, backgroundColor: '#2563eb' },
            }),
          ],
        }),
      }),
    );

    expect(out).toContain(
      'style={[{ padding: 10, borderRadius: 6, backgroundColor: "#ea580c" }, homeScreenStyles.button]}',
    );
  });

  it('caps percentage widths in generated styles without capping pixel widths', () => {
    const out = generateExpoApp(
      project({
        id: 'home',
        name: 'Home',
        root: node({
          id: 'root',
          type: 'View',
          style: { flexDirection: 'row' },
          children: [
            node({ id: 'fluid', type: 'View', style: { width: '100%' } }),
            node({ id: 'fixed', type: 'View', style: { width: 500 } }),
          ],
        }),
      }),
    );

    expect(out).toContain("maxWidth: '100%'");
    expect(out).toContain('flexShrink: 1');
    expect(out).toContain('width: 500');
  });

  it('generates native components and permits nested content in pressables and buttons', () => {
    const component = (id: string, type: string, children: Node[] = []): Node => {
      const def = getComponent(type);
      if (!def) throw new Error(`Unknown test component ${type}`);
      const defaultProps: Record<string, Record<string, unknown>> = {
        ScrollView: { showsIndicators: true },
        Switch: { value: false, label: 'Toggle' },
        FlatList: { items: 'First item\nSecond item\nThird item' },
        SectionList: { sections: 'Fruits: Apple, Orange\nVegetables: Carrot, Peas' },
        Alert: { title: 'Notice', message: 'Your message goes here.', severity: 'info' },
        ActivityIndicator: { animating: true, size: 'large' },
        Modal: { visible: true, title: 'Modal title' },
      };
      return node({ id, type, props: defaultProps[type] ?? {}, style: def.defaultStyle, children });
    };
    const out = generateExpoApp(
      project({
        id: 's',
        name: 'Native',
        root: node({
          id: 'r',
          type: 'View',
          style: { flex: 1 },
          children: [
            component('scroll', 'ScrollView', [
              node({ id: 'image', type: 'Image', props: { source: 'https://example.test/image.png' } }),
            ]),
            node({
              ...component('button', 'Button', [component('switch', 'Switch')]),
              props: { title: 'Settings' },
            }),
            component('flat', 'FlatList'),
            component('sections', 'SectionList'),
            component('alert', 'Alert'),
            component('spinner', 'ActivityIndicator'),
            component('modal', 'Modal'),
          ],
        }),
      }),
    );

    expect(out).toContain('from \'react-native\'');
    expect(out).toContain('<ScrollView');
    expect(out).toContain('<Image');
    expect(out).toContain('<Pressable');
    expect(out).toContain('<Switch');
    expect(out).toContain('<FlatList');
    expect(out).toContain('<SectionList');
    expect(out).toContain('accessibilityRole="alert"');
    expect(out).toContain('<ActivityIndicator');
    expect(out).toContain('<Modal');
    expect(out).toContain('StyleSheet.create');
  });

  it('gives colliding screen names and node ids unique identifiers', () => {
    const screen = (id: string): Project['screens'][number] => ({
      id,
      name: 'Home',
      root: node({ id: `root-${id}`, type: 'View', style: { flex: 1 } }),
    });
    const out = generateExpoApp(project(screen('a'), screen('b')));
    expect(out).toContain('function HomeScreen({ navigate }:');
    expect(out).toContain('function HomeScreen2({ navigate }:');
    expect(out).toContain('const homeScreenStyles =');
    expect(out).toContain('const homeScreen2Styles =');
  });

  it('generates screen switching for a multi-screen app', () => {
    const out = generateExpoApp(
      project(
        { id: 'a', name: 'One', root: node({ id: 'r1', type: 'View' }) },
        { id: 'b', name: 'Two', root: node({ id: 'r2', type: 'View' }) },
      ),
    );
    expect(out).toContain("import { useState } from 'react';");
    expect(out).toContain('case "a": return <OneScreen navigate={navigate} />;');
    expect(out).toContain('case "b": return <TwoScreen navigate={navigate} />;');
  });

  it('generates button and pressable navigation actions', () => {
    const out = generateExpoApp(
      project(
        {
          id: 'home',
          name: 'Home',
          root: node({
            id: 'root-home',
            type: 'View',
            children: [
              node({ id: 'button', type: 'Button', props: { title: 'Open', navigateTo: 'details' } }),
              node({ id: 'pressable', type: 'Pressable', props: { title: 'More', navigateTo: 'details' } }),
            ],
          }),
        },
        { id: 'details', name: 'Details', root: node({ id: 'root-details', type: 'View' }) },
      ),
    );
    expect(out.match(/onPress=\{\(\) => navigate\("details"\)\}/g)).toHaveLength(2);
  });

  it('generates Logic Studio actions and conditional branches', () => {
    const out = generateExpoApp({
      ...project({
        id: 'home',
        name: 'Home',
        root: node({
          id: 'root',
          type: 'View',
          children: [node({
            id: 'cta',
            type: 'Button',
            props: { title: 'Open' },
            actions: [{ id: 'open', type: 'navigate', trigger: 'onPress', screenId: 'details' }],
            conditionalBehaviors: [{
              id: 'premium',
              condition: { requestId: 'profile', path: '$.premium', operator: 'exists' },
              actions: [{ id: 'message', type: 'showMessage', trigger: 'onPress', message: 'Premium' }],
            }],
          })],
        }),
      }, { id: 'details', name: 'Details', root: node({ id: 'details-root', type: 'View' }) }),
      apiRequests: [{ id: 'profile', name: 'Profile', method: 'GET', url: 'https://api.example.test/profile', headers: {}, screenId: 'home', trigger: 'manual' }],
    });
    expect(out).toContain('navigate("details");');
    expect(out).toContain('evaluateApiCondition(getApiValue(apiData["profile"], "$.premium")');
    expect(out).toContain('console.log("Premium")');
  });

  it('generates API requests, input bindings, response bindings, and press triggers', () => {
    const out = generateExpoApp({
      ...project({
        id: 'home',
        name: 'Home',
        root: node({
          id: 'root',
          type: 'View',
          children: [
            node({ id: 'name', type: 'TextInput', props: { placeholder: 'Name' } }),
            node({ id: 'send', type: 'Button', props: { title: 'Send' } }),
            node({
              id: 'greeting',
              type: 'Text',
              props: { text: 'Waiting' },
              bindings: { text: { requestId: 'create-user', path: '$.name' } },
            }),
          ],
        }),
      }),
      apiRequests: [
        {
          id: 'create-user',
          name: 'Create user',
          method: 'POST',
          url: 'https://api.example.test/users/{{input:name}}',
          headers: {},
          body: '{"name":"{{input:name}}"}',
          screenId: 'home',
          trigger: 'press',
          triggerNodeId: 'send',
        },
      ],
    });

    expect(out).toContain('value={inputValues["name"] ?? ""}');
    expect(out).toContain('onChangeText={(value) => setInputValue("name", value)}');
    expect(out).toContain('void runApiRequest("create-user");');
    expect(out).toContain('getApiValue(apiData["create-user"], "$.name")');
    expect(out).toContain('replaceApiTokens(request.url, inputValues, true)');
    expect(out).toContain('resolveApiBody(JSON.parse(request.body), inputValues)');
  });

  it('runs screen-load requests when navigation changes to their configured screen', () => {
    const out = generateExpoApp({
      ...project(
        { id: 'home', name: 'Home', root: node({ id: 'home-root', type: 'View' }) },
        { id: 'profile', name: 'Profile', root: node({ id: 'profile-root', type: 'View' }) },
      ),
      apiRequests: [
        {
          id: 'profile-data',
          name: 'Profile data',
          method: 'GET',
          url: 'https://api.example.test/profile',
          headers: {},
          screenId: 'profile',
          trigger: 'screenLoad',
        },
      ],
    });

    expect(out).toContain("import { useEffect, useState } from 'react';");
    expect(out).toContain("request.trigger === 'screenLoad' && request.screenId === screenId");
    expect(out).toContain('}, [screenId]);');
  });

  it('generates conditional rendering based on API response values', () => {
    const out = generateExpoApp({
      ...project({
        id: 'home',
        name: 'Home',
        root: node({
          id: 'root',
          type: 'View',
          children: [
            node({
              id: 'premium',
              type: 'Text',
              props: { text: 'Premium content' },
              visibilityCondition: {
                requestId: 'profile',
                path: '$.premium',
                operator: 'equals',
                value: 'true',
              },
            }),
          ],
        }),
      }),
      apiRequests: [
        {
          id: 'profile',
          name: 'Profile',
          method: 'GET',
          url: 'https://api.example.test/profile',
          headers: {},
          screenId: 'home',
          trigger: 'screenLoad',
        },
      ],
    });

    expect(out).toContain('evaluateApiCondition(getApiValue(apiData["profile"], "$.premium"), "equals", "true")');
    expect(out).toContain('? (');
    expect(out).toContain(') : null');
  });

  it('keeps the generated app light when the editor uses dark mode', () => {
    const out = generateExpoApp({
      ...project({
        id: 's',
        name: 'Dark',
        root: node({
          id: 'root',
          type: 'View',
          style: { backgroundColor: '#ffffff' },
          children: [
            node({ id: 'text', type: 'Text', props: { text: 'Dark text' }, style: { color: '#111111' } }),
            node({ id: 'white', type: 'Text', props: { text: 'White text' }, style: { color: '#ffffff' } }),
            node({ id: 'pressable', type: 'Pressable', props: { title: 'Open' } }),
          ],
        }),
      }),
      theme: 'dark',
    });
    expect(out).toContain("backgroundColor: '#ffffff'");
    expect(out).toContain("color: '#111111'");
    expect(out).not.toContain('#171717');
    expect(out).not.toContain('#fafaf9');
  });

  it('rejects navigation targets that do not exist', () => {
    expect(() =>
      generateExpoApp(
        project({
          id: 'home',
          name: 'Home',
          root: node({
            id: 'root',
            type: 'View',
            children: [node({ id: 'button', type: 'Button', props: { title: 'Open', navigateTo: 'missing' } })],
          }),
        }),
      ),
    ).toThrow(/Navigation target/);
  });

  it('handles a project with no screens', () => {
    expect(generateExpoApp(project())).toContain('return null;');
  });

  it('throws on an invalid tree instead of emitting broken code', () => {
    const bad = project({ id: 's', name: 'Bad', root: node({ id: 'r', type: 'Marquee' }) });
    expect(() => generateExpoApp(bad)).toThrow();
  });
});

describe('free-form styles', () => {
  it('writes absolute positioning into the generated styles', () => {
    const out = generateExpoApp(
      project({
        id: 's',
        name: 'Free',
        root: node({
          id: 'r',
          type: 'View',
          children: [node({ id: 'badge', type: 'Text', props: { text: 'New' }, style: { position: 'absolute', top: 10, left: -4 } })],
        }),
      }),
    );
    expect(out).toContain("position: 'absolute',");
    expect(out).toContain('top: 10,');
    expect(out).toContain('left: -4,');
  });
});
