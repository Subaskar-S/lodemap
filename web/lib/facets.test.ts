import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import {
  ALL_FACETS,
  FACET_LEVELS,
  applyFacets,
  facetCounts,
  isUnfiltered,
  toggleValue,
} from '@/lib/facets';
import { parseReport } from '@/lib/report';

const report = parseReport(usdcReport);

describe('facetCounts', () => {
  it('counts every finding once per facet', () => {
    const counts = facetCounts(report.findings);
    const byLevel = counts.levels.high + counts.levels.elevated + counts.levels.low;
    const byBasis = counts.bases.observed + counts.bases.heuristic;
    expect(byLevel).toBe(report.findings.length);
    expect(byBasis).toBe(report.findings.length);
  });

  it('is zero for no findings', () => {
    expect(facetCounts([])).toEqual({
      levels: { high: 0, elevated: 0, low: 0 },
      bases: { observed: 0, heuristic: 0 },
    });
  });
});

describe('applyFacets', () => {
  it('shows everything with every facet selected', () => {
    expect(applyFacets(report.findings, ALL_FACETS)).toHaveLength(report.findings.length);
  });

  it('shows nothing when no level is selected', () => {
    expect(applyFacets(report.findings, { ...ALL_FACETS, levels: [] })).toEqual([]);
  });

  it('keeps only the selected level', () => {
    const counts = facetCounts(report.findings);
    const shown = applyFacets(report.findings, { ...ALL_FACETS, levels: ['high'] });
    expect(shown).toHaveLength(counts.levels.high);
  });
});

describe('toggleValue', () => {
  it('removes a selected value and adds it back in canonical order', () => {
    const without = toggleValue(FACET_LEVELS, FACET_LEVELS, 'elevated');
    expect(without).toEqual(['high', 'low']);
    expect(toggleValue(without, FACET_LEVELS, 'elevated')).toEqual(['high', 'elevated', 'low']);
  });
});

describe('isUnfiltered', () => {
  it('is true only when everything is selected', () => {
    expect(isUnfiltered(ALL_FACETS)).toBe(true);
    expect(isUnfiltered({ ...ALL_FACETS, bases: ['observed'] })).toBe(false);
  });
});
