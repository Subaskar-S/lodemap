'use client';
import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { THEME_STORAGE_KEY, nextPreference, parsePreference, resolveTheme } from '@/lib/theme';
import type { ThemePreference } from '@/lib/theme';

const CHANGE_EVENT = 'lodemap-theme-change';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const LABELS: Readonly<Record<ThemePreference, string>> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

function readPreference(): ThemePreference {
  try {
    return parsePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'dark';
  }
}

function applyTheme(preference: ThemePreference): void {
  const theme = resolveTheme(preference, window.matchMedia(DARK_QUERY).matches);
  document.documentElement.setAttribute('data-theme', theme);
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    applyTheme(readPreference());
    onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onSystemChange);
  media.addEventListener('change', onSystemChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onSystemChange);
    media.removeEventListener('change', onSystemChange);
  };
}

function choose(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  applyTheme(preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const ICONS = { light: SunIcon, dark: MoonIcon, system: MonitorIcon } as const;

/**
 * One icon button that steps through dark, light and system. The label says which theme is on and
 * which one the next press gives. The choice is saved locally.
 */
export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'dark' as const);
  const next = nextPreference(preference);
  const Icon = ICONS[preference];
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="size-11 sm:size-9"
      aria-label={`Theme: ${LABELS[preference]}. Switch to ${LABELS[next]}.`}
      onClick={() => {
        choose(next);
      }}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}
