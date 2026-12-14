import { describe, expect, it } from 'vitest';
import { findExample, findExampleByAddress, listExamples } from '@/lib/examples';
import { describeControl } from '@/lib/labels';
import { ReportParseError, parseReport } from '@/lib/report';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';

describe('parseReport', () => {
  it('accepts a report produced by the CLI', () => {
    const report = parseReport(usdcReport);
    expect(report.target.kind).toBe('token-mint');
    expect(report.findings.length).toBeGreaterThan(0);
  });
  it('rejects a report with a missing field and names the problem', () => {
    const broken: Record<string, unknown> = { ...usdcReport };
    delete broken.findings;
    expect(() => parseReport(broken)).toThrow(ReportParseError);
  });
  it('rejects a finding with an unknown basis', () => {
    const broken = structuredClone(usdcReport) as { findings: { basis: string }[] };
    const first = broken.findings[0];
    if (first) first.basis = 'guessed';
    expect(() => parseReport(broken)).toThrow(ReportParseError);
  });
  it('rejects non-objects', () => {
    expect(() => parseReport(null)).toThrow(ReportParseError);
    expect(() => parseReport('report')).toThrow(ReportParseError);
  });
});

describe('recorded examples', () => {
  it('are found by id and by address', () => {
    const example = findExample('token-mint-multisig');
    expect(example).toBeDefined();
    expect(listExamples()).toContain(example);
    expect(findExampleByAddress(example?.report.target.address ?? '')).toBe(example);
    expect(findExample('missing')).toBeUndefined();
  });
});

describe('describeControl', () => {
  it('shows the threshold of a multisig', () => {
    const finding = parseReport(usdcReport).findings[0];
    expect(finding && describeControl(finding.authority.control)).toBe('Multisig, 2 of 4');
  });
});
