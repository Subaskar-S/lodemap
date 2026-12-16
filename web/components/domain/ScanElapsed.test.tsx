// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScanElapsed } from '@/components/domain/ScanElapsed';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ScanElapsed', () => {
  it('starts at zero and counts real seconds up to the limit', () => {
    render(<ScanElapsed limitSeconds={5} />);
    expect(screen.getByText('Elapsed: 0 s of at most 5 s')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('Elapsed: 3 s of at most 5 s')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByText('Elapsed: 5 s of at most 5 s')).toBeTruthy();
  });
  it('shows the time in a progress bar with the limit as its maximum', () => {
    render(<ScanElapsed limitSeconds={60} />);
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('max')).toBe('60');
  });
});
