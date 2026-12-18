// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateExpoProject } from '@dhoop/codegen';
import { parseProject } from '@dhoop/schema';
import { Templates } from '../Templates';
import { useEditorStore } from '../store';
import { buildMiniCommerceTemplate } from './miniCommerceApp';

afterEach(cleanup);

describe('MarketLite 5-screen API e-commerce theme', () => {
  it('builds a valid 5-screen Project with FakeStore API requests and passes parseProject + generateExpoProject', () => {
    const template = buildMiniCommerceTemplate(['#f7f7fb', '#ffffff', '#16161d', '#10b981'], 'light');
    expect(template.screens).toHaveLength(5);
    expect(template.apiRequests).toHaveLength(4);

    const parsed = parseProject({ schemaVersion: 1, ...template });
    expect(parsed.screens).toHaveLength(5);
    expect(parsed.navigation?.initialScreenId).toBe('ml-home');

    const exported = generateExpoProject(parsed);
    const screenFiles = Object.keys(exported.files).filter((f) => f.startsWith('src/screens/'));
    expect(screenFiles).toHaveLength(5);
    expect(JSON.parse(exported.files['app.json']!).expo.android.package).toBe('com.dhoop.marketlite');
    const pkg = JSON.parse(exported.files['package.json']!);
    expect(pkg.dependencies.expo).toBeDefined();
    expect(pkg.dependencies['expo-status-bar']).toBeDefined();
    expect(pkg.dependencies['@expo/vector-icons']).toBeDefined();
    expect(pkg.dependencies['expo-font']).toBeDefined();
    expect(pkg.devDependencies['babel-preset-expo']).toBeDefined();
  });

  it('loads all 5 screens into the editor store from the Themes modal', () => {
    const onClose = vi.fn();
    render(<Templates onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /MarketLite/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace my app with MarketLite' }));

    const state = useEditorStore.getState();
    expect(state.project.name).toBe('MarketLite App');
    expect(state.project.screens).toHaveLength(5);
    expect(state.activeScreenId).toBe('ml-home');
    expect(onClose).toHaveBeenCalledTimes(1);
  }, 15000);
});
