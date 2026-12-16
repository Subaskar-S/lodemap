import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import {
  DEFAULT_VIEW,
  MIN_GROUP_SIZE,
  groupSimilar,
  rolesPresent,
  viewFindings,
} from '@/lib/findings';
import tokenReport from '@/fixtures/token-2022-mint.report.json';
import { parseReport } from '@/lib/report';

const findings = parseReport(usdcReport).findings;

describe('viewFindings', () => {
  it('sorts highest score first by default', () => {
    const scores = viewFindings(findings, DEFAULT_VIEW).map((f) => f.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
  it('sorts ascending when asked', () => {
    const scores = viewFindings(findings, { ...DEFAULT_VIEW, direction: 'asc' }).map(
      (f) => f.score,
    );
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
  });
  it('filters by basis and by role', () => {
    expect(viewFindings(findings, { ...DEFAULT_VIEW, basis: 'heuristic' })).toEqual([]);
    const only = viewFindings(findings, { ...DEFAULT_VIEW, role: 'freeze-authority' });
    expect(only.map((f) => f.authority.role)).toEqual(['freeze-authority']);
  });
  it('does not change its input', () => {
    const before = findings.map((f) => f.id);
    viewFindings(findings, { ...DEFAULT_VIEW, direction: 'asc' });
    expect(findings.map((f) => f.id)).toEqual(before);
  });
  it('is deterministic when scores tie', () => {
    const first = findings[0];
    if (!first) throw new Error('fixture has no findings');
    const twins = [
      { ...first, id: 'LODE-MINT-002' },
      { ...first, id: 'LODE-MINT-001' },
    ];
    expect(viewFindings(twins, DEFAULT_VIEW).map((f) => f.id)).toEqual([
      'LODE-MINT-001',
      'LODE-MINT-002',
    ]);
  });
});

describe('rolesPresent', () => {
  it('lists each role once', () => {
    expect(rolesPresent([...findings, ...findings]).length).toBe(rolesPresent(findings).length);
  });
});

describe('groupSimilar', () => {
  const token = parseReport(tokenReport).findings;
  const ordered = viewFindings(token, DEFAULT_VIEW);
  it('folds the nine identical extension authorities of the Token-2022 mint into one group', () => {
    const groups = groupSimilar(ordered);
    const folded = groups.filter((group) => group.findings.length > 1);
    expect(folded).toHaveLength(1);
    expect(folded[0]?.findings).toHaveLength(9);
    expect(groups).toHaveLength(3);
  });
  it('keeps every finding exactly once and in the same order', () => {
    const flat = groupSimilar(ordered).flatMap((group) => group.findings.map((f) => f.id));
    expect(flat).toEqual(ordered.map((f) => f.id));
  });
  it('does not fold runs shorter than the minimum', () => {
    const two = ordered.filter((f) => f.authority.role === 'extension-authority').slice(0, 2);
    expect(two.length).toBeLessThan(MIN_GROUP_SIZE);
    expect(groupSimilar(two).every((group) => group.findings.length === 1)).toBe(true);
  });
  it('returns nothing for no findings', () => {
    expect(groupSimilar([])).toEqual([]);
  });
});
