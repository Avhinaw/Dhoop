// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateExpoProject } from '@dhoop/codegen';
import { parseProject } from '@dhoop/schema';
import { Templates } from '../Templates';
import { useEditorStore } from '../store';
import { buildCommerceTemplate } from './commerceApp';

afterEach(cleanup);

describe('ShopWave 12-screen app theme', () => {
  it('builds a valid 12-screen Project that passes parseProject and generateExpoProject', () => {
    const template = buildCommerceTemplate(['#f7f7fb', '#ffffff', '#16161d', '#6d4aff'], 'light');
    expect(template.screens).toHaveLength(12);

    const parsed = parseProject({ schemaVersion: 1, ...template });
    expect(parsed.screens).toHaveLength(12);
    expect(parsed.navigation?.initialScreenId).toBe('shop-welcome');

    const exported = generateExpoProject(parsed);
    const screenFiles = Object.keys(exported.files).filter((f) => f.startsWith('src/screens/'));
    expect(screenFiles).toHaveLength(12);
    expect(JSON.parse(exported.files['app.json']!).expo.android.package).toBe('com.dhoop.shopwave');
    const pkg = JSON.parse(exported.files['package.json']!);
    expect(pkg.dependencies.expo).toBeDefined();
    expect(pkg.dependencies['expo-status-bar']).toBeDefined();
    expect(pkg.devDependencies['babel-preset-expo']).toBeDefined();
  });

  it('supports dark palette mode', () => {
    const template = buildCommerceTemplate(['#0f1020', '#1c1e36', '#f4f4ff', '#8b7bff'], 'dark');
    const parsed = parseProject({ schemaVersion: 1, ...template });
    expect(parsed.theme).toBe('dark');
    expect(parsed.screens).toHaveLength(12);
  });

  it('loads all 12 screens into the editor store from the Themes modal', () => {
    const onClose = vi.fn();
    render(<Templates onClose={onClose} />);

    expect(screen.getByRole('button', { name: /ShopWave.*12 screens/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Replace my app with ShopWave' }));

    const state = useEditorStore.getState();
    expect(state.project.name).toBe('ShopWave App');
    expect(state.project.screens).toHaveLength(12);
    expect(state.activeScreenId).toBe('shop-welcome');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
