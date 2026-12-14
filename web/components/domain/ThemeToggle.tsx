'use client';

import { useSyncExternalStore } from 'react';
import { THEME_PREFERENCES, THEME_STORAGE_KEY, parsePreference, resolveTheme } from '@/lib/theme';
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
    return 'system';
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

/** Three-way theme switch: light, dark, or follow the system. The choice is saved locally. */
export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribe, readPreference, () => 'system' as const);
  return (
    <div role="group" aria-label="Theme" className="border-line-strong flex rounded border text-sm">
      {THEME_PREFERENCES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={preference === option}
          onClick={() => {
            choose(option);
          }}
          className={`min-h-11 px-3 first:rounded-l last:rounded-r sm:min-h-9 ${
            preference === option ? 'bg-primary text-on-primary' : 'text-muted hover:text-text'
          }`}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  );
}
