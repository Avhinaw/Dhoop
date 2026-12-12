import { describe, expect, it } from 'vitest';
import { sampleProject, type Project } from '@dhoop/schema';
import { generateExpoProject } from '../src';

describe('generateExpoProject', () => {
  it('generates a complete multi-file Expo project for the sample project', () => {
    const result = generateExpoProject(sampleProject);

    expect(result.slug).toBe('sample-app');
    expect(Object.keys(result.files)).toEqual(
      expect.arrayContaining([
        'App.tsx',
        'package.json',
        'app.json',
        'tsconfig.json',
        'babel.config.js',
        'src/theme/tokens.ts',
      ]),
    );

    const screenFiles = Object.keys(result.files).filter((file) => file.startsWith('src/screens/'));
    expect(screenFiles.length).toBe(sampleProject.screens.length);

    const pkg = JSON.parse(result.files['package.json']!);
    expect(pkg.name).toBe('sample-app');
    expect(pkg.dependencies.expo).toBeDefined();
    expect(pkg.dependencies['react-native']).toBeDefined();

    const appJson = JSON.parse(result.files['app.json']!);
    expect(appJson.expo.name).toBe(sampleProject.name);
    expect(appJson.expo.slug).toBe('sample-app');
  });

  it('includes metadata, designTokens, customCode, and API service when configured', () => {
    const project: Project = {
      schemaVersion: 1,
      name: 'Shop Pro!',
      theme: 'dark',
      metadata: {
        description: 'Mobile storefront',
        versionName: '2.1.0',
        versionCode: 42,
        packageName: 'com.acme.shop',
      },
      designTokens: {
        colors: { primary: '#ff5500' },
        spacing: { md: 16 },
        radii: { card: 12 },
        typography: {},
      },
      customCode: {
        components: {
          Badge: 'export function Badge() { return null; }\n',
        },
        actions: {
          track: 'export function track() {}\n',
        },
        dependencies: {
          'lucide-react-native': '^0.460.0',
        },
      },
      screens: [
        {
          id: 'home',
          name: 'Home',
          root: {
            id: 'root',
            type: 'View',
            props: {},
            style: { flex: 1 },
            children: [
              {
                id: 'title',
                type: 'Text',
                props: { text: 'Hello' },
                style: {},
                children: [],
                bindings: { text: { requestId: 'req-1', path: '$.name' } },
              },
            ],
          },
        },
      ],
      apiRequests: [
        {
          id: 'req-1',
          name: 'Load Profile',
          method: 'GET',
          url: 'https://api.example.test/me',
          headers: {},
          screenId: 'home',
          trigger: 'screenLoad',
        },
      ],
    };

    const result = generateExpoProject(project);
    expect(result.slug).toBe('shop-pro');

    const pkg = JSON.parse(result.files['package.json']!);
    expect(pkg.version).toBe('2.1.0');
    expect(pkg.dependencies['lucide-react-native']).toBe('^0.460.0');

    const appJson = JSON.parse(result.files['app.json']!);
    expect(appJson.expo.description).toBe('Mobile storefront');
    expect(appJson.expo.userInterfaceStyle).toBe('dark');
    expect(appJson.expo.android).toEqual({ package: 'com.acme.shop', versionCode: 42 });
    expect(appJson.expo.ios).toEqual({ bundleIdentifier: 'com.acme.shop' });

    expect(result.files['src/services/api.ts']).toContain('export const apiRequests =');
    expect(result.files['src/services/api.ts']).toContain('export function getApiValue');
    expect(result.files['src/screens/HomeScreen.tsx']).toContain("import { getApiValue } from '../services/api';");
    expect(result.files['src/theme/tokens.ts']).toContain('"#ff5500"');
    expect(result.files['src/custom/components/Badge.tsx']).toContain('export function Badge');
    expect(result.files['src/custom/actions/track.ts']).toContain('export function track');
    expect(result.files['App.tsx']).toContain("import { HomeScreen } from './src/screens/HomeScreen';");
    expect(result.files['App.tsx']).toContain("import { apiRequests, replaceApiTokens, resolveApiBody } from './src/services/api';");
  });

  it('uses navigation.initialScreenId when specified', () => {
    const project: Project = {
      schemaVersion: 1,
      name: 'Nav App',
      navigation: {
        mode: 'stack',
        initialScreenId: 'second',
        routes: [],
        deepLinks: {},
      },
      screens: [
        { id: 'first', name: 'First', root: { id: 'r1', type: 'View', props: {}, style: {}, children: [] } },
        { id: 'second', name: 'Second', root: { id: 'r2', type: 'View', props: {}, style: {}, children: [] } },
      ],
    };

    const result = generateExpoProject(project);
    expect(result.files['App.tsx']).toContain('useState("second")');
  });
});
