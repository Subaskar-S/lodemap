import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { parseReport } from '@/lib/report';
import { recomputeScore } from '@/lib/risk';
import { basisCounts, summarize } from '@/lib/summary';

describe('summarize', () => {
  it('counts levels and finds the top finding', () => {
    const report = parseReport(usdcReport);
    const summary = summarize(report.findings);
    const total = Object.values(summary.counts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(report.findings.length);
    const best = Math.max(...report.findings.map((f) => f.score));
    expect(summary.top?.score).toBe(best);
  });
  it('returns no top finding for an empty list', () => {
    expect(summarize([])).toEqual({ counts: { none: 0, low: 0, elevated: 0, high: 0 }, top: null });
  });
});

describe('basisCounts', () => {
  it('splits the findings of a recorded report by basis', () => {
    const report = parseReport(usdcReport);
    const counts = basisCounts(report.findings);
    expect(counts.observed + counts.heuristic).toBe(report.findings.length);
  });
  it('is zero for no findings', () => {
    expect(basisCounts([])).toEqual({ observed: 0, heuristic: 0 });
  });
});
describe('recomputeScore', () => {
  it('reproduces the stored score of every recorded finding', () => {
    for (const finding of parseReport(usdcReport).findings) {
      const { role_weight, control_factor, value_factor } = finding.factors;
      expect(recomputeScore(role_weight, control_factor, value_factor)).toBe(finding.score);
    }
  });
  it('rounds down', () => {
    expect(recomputeScore(3_333, 3_333, 10_000)).toBe(1_110);
  });
});
