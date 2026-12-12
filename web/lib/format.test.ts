import { describe, expect, it } from 'vitest';

import { formatBytes } from './format';

describe('formatBytes', () => {
  it('formats the ML-DSA-44 signature size with a thousands separator', () => {
    expect(formatBytes(2420)).toBe('2,420 B');
  });

  it('formats small values without a separator', () => {
    expect(formatBytes(64)).toBe('64 B');
  });

  it('rejects negative values', () => {
    expect(() => formatBytes(-1)).toThrow(RangeError);
  });

  it('rejects fractional values', () => {
    expect(() => formatBytes(1.5)).toThrow(RangeError);
  });
});
