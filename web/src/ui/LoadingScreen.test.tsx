// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { LoadingScreen } from './LoadingScreen';

afterEach(() => {
  cleanup();
});

describe('LoadingScreen', () => {
  it('renders fullscreen and overlay variants with title and subtitle', () => {
    const { rerender } = render(
      <LoadingScreen variant="fullscreen" title="Booting Studio" subtitle="Loading assets" />,
    );
    const status = screen.getByRole('status');
    expect(status.className).toContain('fixed');
    expect(screen.getByText('Booting Studio')).toBeTruthy();
    expect(screen.getByText('Loading assets')).toBeTruthy();

    rerender(<LoadingScreen variant="overlay" title="Saving project" subtitle="Syncing" />);
    expect(screen.getByRole('status').className).toContain('absolute');
    expect(screen.getByText('Saving project')).toBeTruthy();
  });

  it('renders skeleton variant with requested card count', () => {
    render(<LoadingScreen variant="skeleton" title="Loading projects…" count={4} />);
    const status = screen.getByRole('status');
    expect(screen.getByText('Loading projects…')).toBeTruthy();
    expect(status.querySelectorAll('.glass-loader-card')).toHaveLength(4);
  });

  it('renders pill variant for compact inline status', () => {
    render(<LoadingScreen variant="pill" title="Fetching API response…" />);
    const status = screen.getByRole('status');
    expect(status.className).toContain('rounded-full');
    expect(screen.getByText('Fetching API response…')).toBeTruthy();
  });
});
