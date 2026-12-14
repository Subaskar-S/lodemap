import { describe, expect, it } from 'vitest';
import multisig from '@/fixtures/token-mint-multisig.report.json';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import stake from '@/fixtures/stake-account.report.json';
import { keyStats } from '@/lib/report-stats';
import { parseReport } from '@/lib/report';

describe('keyStats', () => {
  it('counts the four signer keys of each 2-of-4 multisig once per distinct key', () => {
    const stats = keyStats(parseReport(multisig));
    expect(stats.ed25519Keys).toBe(8);
    expect(stats.authoritiesWithKeys).toBe(2);
  });
  it('counts one key behind many authorities once', () => {
    const report = parseReport(token2022);
    const stats = keyStats(report);
    expect(stats.authoritiesWithKeys).toBe(report.findings.length);
    expect(stats.ed25519Keys).toBeLessThan(report.findings.length);
  });
  it('counts program-derived authorities apart and never as keys', () => {
    const stats = keyStats(parseReport(stake));
    expect(stats).toEqual({ ed25519Keys: 0, authoritiesWithKeys: 0, programDerived: 2 });
  });
  it('is zero for no findings', () => {
    expect(keyStats({ findings: [] })).toEqual({
      ed25519Keys: 0,
      authoritiesWithKeys: 0,
      programDerived: 0,
    });
  });
});
