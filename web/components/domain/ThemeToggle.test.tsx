// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '@/components/domain/ThemeToggle';
import { nextPreference, parsePreference, resolveTheme } from '@/lib/theme';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

describe('ThemeToggle', () => {
  it('starts on dark and says what the next press does', () => {
    render(<ThemeToggle />);
    expect(screen.getByRole('button', { name: 'Theme: Dark. Switch to Light.' })).toBeTruthy();
  });

  it('steps through light and system, saving each choice', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole('button'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('lodemap-theme')).toBe('light');
    await user.click(screen.getByRole('button'));
    expect(localStorage.getItem('lodemap-theme')).toBe('system');
    // The mocked system setting is light.
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    await user.click(screen.getByRole('button'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});

describe('theme helpers', () => {
  it('treat unknown or missing stored values as dark', () => {
    expect(parsePreference('purple')).toBe('dark');
    expect(parsePreference(null)).toBe('dark');
    expect(parsePreference('system')).toBe('system');
    expect(parsePreference('light')).toBe('light');
  });

  it('resolve the system preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('cycle dark, light, system', () => {
    expect(nextPreference('dark')).toBe('light');
    expect(nextPreference('light')).toBe('system');
    expect(nextPreference('system')).toBe('dark');
  });
});
