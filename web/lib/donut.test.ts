import { describe, expect, it } from 'vitest';
import { donutSegments } from '@/lib/donut';

const none = { none: 0, low: 0, elevated: 0, high: 0 } as const;

describe('donutSegments', () => {
  it('returns no arcs for no findings', () => {
    expect(donutSegments(none, 100, 2)).toEqual([]);
  });

  it('fills the whole ring when one level is present', () => {
    const [only, ...rest] = donutSegments({ ...none, high: 3 }, 100, 2);
    expect(rest).toEqual([]);
    expect(only).toEqual({ level: 'high', count: 3, length: 100, start: 0 });
  });

  it('splits by count, orders high first and leaves a gap after each arc', () => {
    const segments = donutSegments({ ...none, low: 1, high: 1, elevated: 2 }, 100, 4);
    expect(segments.map((s) => s.level)).toEqual(['high', 'elevated', 'low']);
    // usable = 100 - 3 * 4 = 88, split 1:2:1
    expect(segments.map((s) => s.length)).toEqual([22, 44, 22]);
    expect(segments.map((s) => s.start)).toEqual([0, 26, 74]);
  });

  it('rejects a bad circumference or gap', () => {
    expect(() => donutSegments(none, 0, 1)).toThrow(RangeError);
    expect(() => donutSegments(none, 10, -1)).toThrow(RangeError);
  });
});
