// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WIDE_QUERY, useWideScreen } from '@/lib/use-wide-screen';

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubMatchMedia(matches: boolean) {
  const addEventListener = vi.fn();
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation(() => ({ matches, addEventListener, removeEventListener: vi.fn() })),
  );
  return addEventListener;
}

describe('useWideScreen', () => {
  it('uses the same breakpoint as the xl classes', () => {
    expect(WIDE_QUERY).toBe('(min-width: 80rem)');
  });
  it('is true on a wide screen and listens for a change', () => {
    const listen = stubMatchMedia(true);
    const { result } = renderHook(() => useWideScreen());
    expect(result.current).toBe(true);
    expect(listen).toHaveBeenCalledWith('change', expect.any(Function));
  });
  it('is false on a narrow screen', () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useWideScreen());
    expect(result.current).toBe(false);
  });
  it('is false when the browser has no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useWideScreen());
    expect(result.current).toBe(false);
  });
});
