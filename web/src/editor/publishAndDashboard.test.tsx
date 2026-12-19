// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { BuildPanel } from './BuildPanel';
import { useEditorStore } from './store';
import { resetUiStore } from './uiStore';

beforeEach(() => {
  resetUiStore();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Publish Studio & SaaS Workspace Dashboard', () => {
  it('renders Mobile Builds (APK/AAB), Web Deploy, and Expo Go QR tabs in BuildPanel', () => {
    render(<BuildPanel onClose={() => { }} />);

    expect(screen.getByText('Publish & Build Studio')).toBeTruthy();
    expect(screen.getByText('Android AAB (Google Play Store)')).toBeTruthy();
    expect(screen.queryByText('iOS IPA (App Store / TestFlight)')).toBeNull();
    expect(screen.getByLabelText('App screen size & safe area')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Web Deploy' }));
    expect(screen.getByText('Static Web Deployment')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Expo Go QR' }));
    expect(screen.getByLabelText('Expo Go QR code')).toBeTruthy();
    expect(screen.getByText('Preview on Phone with Expo Go')).toBeTruthy();
  });

  it('opens the Workspace Dashboard from TopBar and launches the 12-screen ShopWave template', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    expect(screen.getByText('Your App Projects')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Builds' }));
    fireEvent.click(screen.getByRole('button', { name: 'Build APK / Publish' }));
    expect(screen.getByText('Publish & Build Studio')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));
    expect(screen.getByText('ShopWave Commerce')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Use ShopWave Template' }));
    expect(useEditorStore.getState().project.screens).toHaveLength(12);
    expect(screen.getByLabelText('Library')).toBeTruthy();
  });
});
