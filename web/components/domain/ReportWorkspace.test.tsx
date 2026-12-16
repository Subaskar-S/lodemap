// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { ReportWorkspace } from '@/components/domain/ReportWorkspace';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { facetCounts } from '@/lib/facets';
import { parseReport } from '@/lib/report';

const report = parseReport(usdcReport);
const counts = facetCounts(report.findings);

function setup() {
  render(
    <EvidenceProvider findings={report.findings} formulaVersion={report.formula_version}>
      <ReportWorkspace target={report.target} findings={report.findings} />
    </EvidenceProvider>,
  );
}

describe('ReportWorkspace', () => {
  it('shows every finding until a filter is switched off', () => {
    setup();
    expect(screen.getByRole('status').textContent).toBe(
      `Showing ${String(report.findings.length)} of ${String(report.findings.length)}`,
    );
  });

  it('removes a severity from the count when its box is unchecked', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('checkbox', { name: /High/ }));
    expect(screen.getByRole('status').textContent).toBe(
      `Showing ${String(report.findings.length - counts.levels.high)} of ${String(report.findings.length)}`,
    );
  });

  it('shows the same authorities in the table view of the map', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('tab', { name: 'Table view' }));
    expect(screen.getByRole('table', { name: /Authorities of this address/ })).toBeTruthy();
  });

  it('clears the filters again', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('checkbox', { name: /Observed/ }));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('status').textContent).toContain(
      `${String(report.findings.length)} of`,
    );
  });
  it('does not show the revoked notice while an authority has a key', () => {
    setup();
    expect(screen.queryByRole('note')).toBeNull();
  });
  it('explains how to read the authority map', () => {
    setup();
    expect(screen.getByText(/How to read it/)).toBeTruthy();
  });
});
