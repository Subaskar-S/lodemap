import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { DEFAULT_VIEW, rolesPresent, viewFindings } from '@/lib/findings';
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
