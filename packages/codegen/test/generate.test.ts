import { describe, expect, it } from 'vitest';
import { sampleProject } from '@dhoop/schema';
import { generateExpoApp } from '../src';

describe('generateExpoApp', () => {
  it('generates React Native components and styles from the first screen', () => {
    const code = generateExpoApp(sampleProject);

    expect(code).toContain("from 'react-native'");
    expect(code).toContain('<RNText style=');
    expect(code).toContain('{"Welcome to Dhoop"}');
    expect(code).toContain('title={"Get started"}');
  });

  it('escapes text through a JavaScript string literal', () => {
    const screen = sampleProject.screens[0];
    if (!screen) throw new Error('sample has no screen');
    const project = {
      ...sampleProject,
      screens: [
        {
          ...screen,
          root: {
            ...screen.root,
            children: [
              ...screen.root.children,
              {
                id: 'quoted-text',
                type: 'Text',
                props: { text: 'He said "yes"' },
                style: {},
                children: [],
              },
            ],
          },
        },
      ],
    };

    expect(generateExpoApp(project)).toContain('{"He said \\"yes\\""}');
  });

  it('requires at least one screen', () => {
    expect(() => generateExpoApp({ ...sampleProject, screens: [] })).toThrow(
      'Cannot generate an Expo app without at least one screen',
    );
  });
});
