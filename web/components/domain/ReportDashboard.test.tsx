// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { ReportDashboard } from '@/components/domain/ReportDashboard';
import { keyStats } from '@/lib/report-stats';
import { parseReport } from '@/lib/report';

describe('ReportDashboard', () => {
  it('shows counts computed from the findings of a recorded report', () => {
    const report = parseReport(usdcReport);
    render(<ReportDashboard findings={report.findings} keys={keyStats(report)} />);
    expect(screen.getByText('findings')).toBeTruthy();
    expect(screen.getByText('Distinct Ed25519 keys')).toBeTruthy();
    expect(screen.getAllByText('High').length).toBeGreaterThan(0);
    expect(screen.getByText('Elevated')).toBeTruthy();
    expect(screen.getByText('Low')).toBeTruthy();
  });

  it('says there is no top score when there are no findings', () => {
    render(
      <ReportDashboard
        findings={[]}
        keys={{ ed25519Keys: 0, authoritiesWithKeys: 0, programDerived: 0 }}
      />,
    );
    expect(screen.getByText('None')).toBeTruthy();
  });
});
