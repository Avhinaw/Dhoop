// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { generateExpoProject } from '@dhoop/codegen';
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

  it('configures app icon, notification icon, splash screen, orientation, and permissions into project metadata and app.json', () => {
    render(<BuildPanel onClose={() => { }} />);

    fireEvent.change(screen.getByLabelText('App icon image URL'), {
      target: { value: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    fireEvent.change(screen.getByLabelText('Notification icon image URL'), {
      target: { value: 'data:image/png;base64,AAAA' },
    });
    fireEvent.change(screen.getByLabelText('Splash screen image URL'), {
      target: { value: 'https://cdn.example.com/splash.png' },
    });
    fireEvent.change(screen.getByLabelText('Screen orientation'), {
      target: { value: 'landscape' },
    });
    fireEvent.change(screen.getByLabelText('Deep link scheme'), {
      target: { value: 'mycustomapp' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'CAMERA' }));

    const project = useEditorStore.getState().project;
    expect(project.metadata?.appIconUri).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(project.metadata?.notificationIconUri).toBe('data:image/png;base64,AAAA');
    expect(project.metadata?.orientation).toBe('landscape');
    expect(project.metadata?.scheme).toBe('mycustomapp');
    expect(project.metadata?.androidPermissions).toContain('CAMERA');

    const generated = generateExpoProject(project);
    expect(generated.files['assets/icon.png']).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(generated.files['assets/notification-icon.png']).toBe('data:image/png;base64,AAAA');
    const appJson = JSON.parse(generated.files['app.json']!) as {
      expo: {
        icon?: string;
        scheme?: string;
        orientation?: string;
        notification?: { icon?: string; color?: string };
        splash?: { image?: string; backgroundColor?: string; resizeMode?: string };
        android?: { adaptiveIcon?: { foregroundImage?: string; backgroundColor?: string }; permissions?: string[] };
      };
    };
    expect(appJson.expo.icon).toBe('./assets/icon.png');
    expect(appJson.expo.scheme).toBe('mycustomapp');
    expect(appJson.expo.orientation).toBe('landscape');
    expect(appJson.expo.notification?.icon).toBe('./assets/notification-icon.png');
    expect(appJson.expo.splash?.image).toBe('https://cdn.example.com/splash.png');
    expect(appJson.expo.android?.adaptiveIcon?.foregroundImage).toBe('./assets/icon.png');
    expect(appJson.expo.android?.permissions).toContain('CAMERA');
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
