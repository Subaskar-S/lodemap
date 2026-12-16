import { describe, expect, it } from 'vitest';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import program from '@/fixtures/upgradeable-program.report.json';
import { parseReport } from '@/lib/report';
import { verdictOf } from '@/lib/verdict';

describe('verdictOf', () => {
  it('names the highest-scoring authority of the Token-2022 recording', () => {
    const report = parseReport(token2022);
    const verdict = verdictOf(report.findings);
    expect(verdict).toMatchObject({
      findingId: 'LODE-MINT-001',
      role: 'Mint authority',
      control: 'Multisig, 1 of 6',
      score: '90.0',
      level: 'high',
      others: report.findings.length - 1,
    });
  });

  it('reports a program-derived upgrade authority without calling it safe', () => {
    const verdict = verdictOf(parseReport(program).findings);
    expect(verdict?.role).toBe('Upgrade authority');
    expect(verdict?.control).toContain('Program-derived address');
    expect(verdict?.level).toBe('elevated');
  });

  it('is null without findings', () => {
    expect(verdictOf([])).toBeNull();
  });

  it('is null when every authority is revoked', () => {
    const report = parseReport(token2022);
    const revoked = report.findings.map((finding) => ({
      ...finding,
      authority: { ...finding.authority, control: { class: 'immutable' as const } },
    }));
    expect(verdictOf(revoked)).toBeNull();
  });
});
