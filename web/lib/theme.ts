/** Storage key. `public/theme-init.js` reads the same key, so keep them in sync. */
export const THEME_STORAGE_KEY = 'lodemap-theme';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

/** Parses a stored value. A missing or unknown value means `dark`, the default theme. */
export function parsePreference(raw: string | null): ThemePreference {
  return raw === 'light' || raw === 'system' ? raw : 'dark';
}

/** The preference after this one when the single theme button is pressed. */
export function nextPreference(current: ThemePreference): ThemePreference {
  if (current === 'dark') return 'light';
  if (current === 'light') return 'system';
  return 'dark';
}

/** Turns a preference and the system setting into the theme to show. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  return preference;
}
