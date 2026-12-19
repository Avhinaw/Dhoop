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

  it('uses navigation.initialScreenId and React Navigation with deepLinks', () => {
    const project: Project = {
      schemaVersion: 1,
      name: 'Nav App',
      navigation: {
        mode: 'tabs',
        initialScreenId: 'second',
        routes: [
          { screenId: 'first', path: '/first', protected: false },
          { screenId: 'second', path: '/second', protected: false },
        ],
        deepLinks: {
          second: 'navapp://second',
        },
      },
      variables: [
        { id: 'themePref', name: 'Theme Pref', scope: 'persistent', valueType: 'string', initialValue: 'dark' },
      ],
      screens: [
        {
          id: 'first',
          name: 'First',
          root: {
            id: 'r1',
            type: 'View',
            props: {},
            style: {},
            children: [],
            animation: { preset: 'fade', trigger: 'onLoad', duration: 300, delay: 0, repeat: 0, easing: 'easeOut' },
          },
        },
        { id: 'second', name: 'Second', root: { id: 'r2', type: 'View', props: {}, style: {}, children: [] } },
      ],
    };

    const result = generateExpoProject(project);
    const appTsx = result.files['App.tsx']!;
    expect(appTsx).toContain("import { NavigationContainer } from '@react-navigation/native';");
    expect(appTsx).toContain("import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';");
    expect(appTsx).toContain('initialRouteName={"second"}');
    expect(appTsx).toContain('linking={linking}');
    expect(appTsx).toContain("import AsyncStorage from '@react-native-async-storage/async-storage';");
    expect(result.files['src/state/variables.ts']).toContain('"themePref": "dark"');
    expect(result.files['src/components/AnimatedNode.tsx']).toContain('export function AnimatedNode');
    expect(result.files['src/screens/FirstScreen.tsx']).toContain('<AnimatedNode');

    const pkg = JSON.parse(result.files['package.json']!);
    expect(pkg.dependencies['@react-navigation/bottom-tabs']).toBeDefined();
    expect(pkg.dependencies['@react-native-async-storage/async-storage']).toBeDefined();
  });

  it('generates LinearGradient, Icon, Card, Badge, Avatar, Divider, and ProgressBar with Expo dependencies', () => {
    const project: Project = {
      schemaVersion: 1,
      name: 'Modern UI',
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
                id: 'grad',
                type: 'LinearGradient',
                props: { startColor: '#6d4aff', endColor: '#ec4899', direction: 'diagonal' },
                style: { padding: 20 },
                children: [
                  { id: 'ico', type: 'Icon', props: { name: 'sparkles', size: 24, color: '#ffffff' }, style: {}, children: [] },
                ],
              },
              {
                id: 'card',
                type: 'Card',
                props: { elevated: true },
                style: {},
                children: [
                  { id: 'av', type: 'Avatar', props: { initials: 'AB', size: 40, backgroundColor: '#6d4aff' }, style: {}, children: [] },
                  { id: 'bg', type: 'Badge', props: { text: 'Pro', variant: 'success' }, style: {}, children: [] },
                  { id: 'dv', type: 'Divider', props: { color: '#e7e5e4', thickness: 1 }, style: {}, children: [] },
                  { id: 'pb', type: 'ProgressBar', props: { progress: 80, color: '#6d4aff', trackColor: '#e7e5e4', height: 8 }, style: {}, children: [] },
                ],
              },
            ],
          },
        },
      ],
    };

    const result = generateExpoProject(project);
    const pkg = JSON.parse(result.files['package.json']!);
    expect(pkg.dependencies['expo-linear-gradient']).toBeDefined();
    expect(pkg.dependencies['@expo/vector-icons']).toBeDefined();
    expect(pkg.dependencies['expo-font']).toBeDefined();
    expect(pkg.dependencies['expo-asset']).toBeDefined();
    expect(pkg.devDependencies['babel-preset-expo']).toBeDefined();

    const homeScreen = result.files['src/screens/HomeScreen.tsx']!;
    expect(homeScreen).toContain("import { LinearGradient } from 'expo-linear-gradient';");
    expect(homeScreen).toContain("import { Ionicons } from '@expo/vector-icons';");
    expect(homeScreen).toContain("colors={['#6d4aff', '#ec4899']}");
    expect(homeScreen).toContain('<Ionicons name="sparkles" size={24} color="#ffffff"');
  });

  it('declares every external package imported in generated files inside package.json dependencies', () => {
    const navModes = ['stack', 'tabs', 'drawer'] as const;
    for (const mode of navModes) {
      const project: Project = {
        schemaVersion: 1,
        name: `All Deps ${mode}`,
        theme: 'light',
        variables: [{ id: 'token', name: 'Token', scope: 'persistent', valueType: 'string', initialValue: '' }],
        navigation: {
          mode,
          initialScreenId: 'home',
          routes: [{ screenId: 'home', path: '/home' }, { screenId: 'map', path: '/map' }],
        },
        screens: [
          {
            id: 'home',
            name: 'Home',
            root: {
              id: 'r1',
              type: 'View',
              props: {},
              style: { flex: 1 },
              children: [
                { id: 'g1', type: 'LinearGradient', props: { startColor: '#000', endColor: '#111', direction: 'vertical' }, style: {}, children: [] },
                { id: 'i1', type: 'Icon', props: { name: 'home', size: 20, color: '#000' }, style: {}, children: [] },
              ],
            },
          },
          {
            id: 'map',
            name: 'Map',
            root: {
              id: 'r2',
              type: 'View',
              props: {},
              style: { flex: 1 },
              children: [
                { id: 'm1', type: 'MapView', props: { latitude: 0, longitude: 0, latitudeDelta: 0.1, longitudeDelta: 0.1 }, style: {}, children: [] },
              ],
            },
          },
        ],
      };

      const result = generateExpoProject(project);
      const pkg = JSON.parse(result.files['package.json']!) as { dependencies: Record<string, string> };
      const importRe = /from\s+['"]([^.'"][^'"]*)['"]/g;

      for (const [filePath, source] of Object.entries(result.files)) {
        if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) continue;
        for (const match of source.matchAll(importRe)) {
          const spec = match[1]!;
          const pkgName = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]!;
          expect(pkg.dependencies[pkgName], `Missing ${pkgName} in package.json for ${filePath} (${mode})`).toBeDefined();
        }
      }
      expect(pkg.dependencies['expo-asset']).toBeDefined();
    }
  });

  it('preloads Ionicons font and respects metadata.displayMode for safe-area, compact, and fullscreen', () => {
    const baseProject = (displayMode: 'safe-area' | 'compact' | 'fullscreen'): Project => ({
      schemaVersion: 1,
      name: 'Display Mode App',
      metadata: {
        description: '',
        versionName: '1.0.0',
        versionCode: 1,
        packageName: 'com.dhoop.display',
        displayMode,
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
            children: [{ id: 'ic1', type: 'Icon', props: { name: 'heart', size: 20, color: '#ef4444' }, style: {}, children: [] }],
          },
        },
      ],
    });

    const safe = generateExpoProject(baseProject('safe-area'));
    expect(safe.files['App.tsx']).toContain("import { useFonts } from 'expo-font';");
    expect(safe.files['App.tsx']).toContain('useFonts(Ionicons.font)');
    expect(safe.files['App.tsx']).toContain('<SafeAreaView');
    expect(safe.files['App.tsx']).toContain('translucent={false}');
    expect(JSON.parse(safe.files['app.json']!).expo.plugins).toEqual(['expo-font']);

    const compact = generateExpoProject(baseProject('compact'));
    expect(compact.files['App.tsx']).toContain('paddingHorizontal: 12, paddingVertical: 8');

    const full = generateExpoProject(baseProject('fullscreen'));
    expect(full.files['App.tsx']).not.toContain('<SafeAreaView');
    expect(full.files['App.tsx']).toContain('<SafeAreaProvider>');
  });
});
