'use client';
import { useSyncExternalStore } from 'react';

/** Tailwind's `xl` breakpoint, in rem so it follows the reader's font size like the CSS does. */
export const WIDE_QUERY = '(min-width: 80rem)';

function subscribe(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const list = window.matchMedia(WIDE_QUERY);
  list.addEventListener('change', onChange);
  return () => {
    list.removeEventListener('change', onChange);
  };
}

function snapshot(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(WIDE_QUERY).matches;
}

/**
 * True when the screen is wide enough for the report to show its inspector beside the map. The
 * server and the first client render say false, so the markup always matches before hydration.
 */
export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
