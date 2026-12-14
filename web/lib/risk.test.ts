import { describe, expect, it } from 'vitest';
import { formatPercent, formatScore, riskLevel } from '@/lib/risk';

describe('riskLevel', () => {
  it('uses the same thresholds as the SARIF output', () => {
    expect(riskLevel(0)).toBe('none');
    expect(riskLevel(1)).toBe('low');
    expect(riskLevel(3_999)).toBe('low');
    expect(riskLevel(4_000)).toBe('elevated');
    expect(riskLevel(6_999)).toBe('elevated');
    expect(riskLevel(7_000)).toBe('high');
    expect(riskLevel(10_000)).toBe('high');
  });
  it('rejects values outside 0 to 10000 and non-integers', () => {
    expect(() => riskLevel(-1)).toThrow(RangeError);
    expect(() => riskLevel(10_001)).toThrow(RangeError);
    expect(() => riskLevel(40.5)).toThrow(RangeError);
  });
});

describe('formatScore', () => {
  it('truncates to one decimal like the Rust renderer', () => {
    expect(formatScore(7_650)).toBe('76.5');
    expect(formatScore(4_000)).toBe('40.0');
    expect(formatScore(7_699)).toBe('76.9');
    expect(formatScore(0)).toBe('0.0');
    expect(formatScore(10_000)).toBe('100.0');
  });
});

describe('formatPercent', () => {
  it('drops trailing zeros', () => {
    expect(formatPercent(8_500)).toBe('85%');
    expect(formatPercent(1_250)).toBe('12.5%');
    expect(formatPercent(1_205)).toBe('12.05%');
  });
});
