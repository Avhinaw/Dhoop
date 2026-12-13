// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhoneFrame } from './PhoneFrame';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('PhoneFrame', () => {
  it('places app content below the camera status area', () => {
    render(
      <PhoneFrame>
        <div>App content</div>
      </PhoneFrame>,
    );

    const viewport = screen.getByTestId('screen-viewport');
    const statusBar = screen.getByTestId('phone-status-bar');
    const appRoot = screen.getByTestId('phone-app-root');

    expect(viewport.firstElementChild).toBe(statusBar);
    expect(statusBar.nextElementSibling).toBe(appRoot);
    expect(statusBar.className).toContain('relative');
    expect(statusBar.className).not.toContain('absolute');
  });

  it('shows and updates the local current time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 9, 41));
    render(<PhoneFrame>App content</PhoneFrame>);

    const statusBar = screen.getByTestId('phone-status-bar');
    const formattedTime = () =>
      new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

    expect(statusBar.textContent).toContain(formattedTime());

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(statusBar.textContent).toContain(formattedTime());
  });

  it('keeps the app viewport light regardless of the editor theme', () => {
    render(<PhoneFrame>App content</PhoneFrame>);
    const viewport = screen.getByTestId('screen-viewport') as HTMLElement;
    expect(viewport.className).toContain('bg-white');
    expect(screen.getByTestId('phone-status-bar').className).toContain('text-black');
    expect(screen.getByTestId('phone-app-root').className).toContain('overflow-y-auto');
  });
});
