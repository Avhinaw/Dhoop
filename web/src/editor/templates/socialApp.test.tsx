// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateExpoProject } from '@dhoop/codegen';
import { parseProject } from '@dhoop/schema';
import { Templates } from '../Templates';
import { useEditorStore } from '../store';
import { buildSocialTemplate } from './socialApp';

afterEach(cleanup);

describe('InstaVibe 12-screen Instagram-style social app theme', () => {
  it('builds a valid 12-screen Project that passes parseProject and generateExpoProject', () => {
    const template = buildSocialTemplate(['#f7f7fb', '#ffffff', '#16161d', '#6d4aff'], 'light');
    expect(template.screens).toHaveLength(12);

    const parsed = parseProject({ schemaVersion: 1, ...template });
    expect(parsed.screens).toHaveLength(12);
    expect(parsed.navigation?.initialScreenId).toBe('ig-feed');

    const exported = generateExpoProject(parsed);
    const screenFiles = Object.keys(exported.files).filter((f) => f.startsWith('src/screens/'));
    expect(screenFiles).toHaveLength(12);
    expect(JSON.parse(exported.files['app.json']!).expo.android.package).toBe('com.dhoop.instavibe');
    const pkg = JSON.parse(exported.files['package.json']!);
    expect(pkg.dependencies.expo).toBeDefined();
    expect(pkg.dependencies['expo-status-bar']).toBeDefined();
    expect(pkg.dependencies['@expo/vector-icons']).toBeDefined();
    expect(pkg.dependencies['expo-font']).toBeDefined();
    expect(pkg.dependencies['expo-asset']).toBeDefined();
    expect(pkg.dependencies['expo-linear-gradient']).toBeDefined();
    expect(pkg.dependencies['@react-native-async-storage/async-storage']).toBeDefined();
    expect(pkg.devDependencies['babel-preset-expo']).toBeDefined();

    const feedScreen = parsed.screens.find((s) => s.id === 'ig-feed')!;
    expect(feedScreen.root.children[0]?.type).toBe('ScrollView');
    expect(feedScreen.root.children[0]?.style.flex).toBe(1);
    const feedCode = exported.files['src/screens/FeedScreen.tsx'] ?? '';
    expect(feedCode).toContain('ScrollView');
    expect(feedCode).toContain('Image');
  });

  it('supports dark palette mode', () => {
    const template = buildSocialTemplate(['#0f1020', '#1c1e36', '#f4f4ff', '#8b7bff'], 'dark');
    const parsed = parseProject({ schemaVersion: 1, ...template });
    expect(parsed.theme).toBe('dark');
    expect(parsed.screens).toHaveLength(12);
  });

  it('loads all 12 screens into the editor store from the Themes modal', () => {
    const onClose = vi.fn();
    render(<Templates onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /InstaVibe/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace my app with InstaVibe' }));

    const state = useEditorStore.getState();
    expect(state.project.name).toBe('InstaVibe App');
    expect(state.project.screens).toHaveLength(12);
    expect(state.activeScreenId).toBe('ig-feed');
    expect(onClose).toHaveBeenCalledTimes(1);
  }, 15000);
});
