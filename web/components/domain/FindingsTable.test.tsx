// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { FindingsTable } from '@/components/domain/FindingsTable';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { parseReport } from '@/lib/report';

const report = parseReport(usdcReport);

function setup() {
  render(
    <EvidenceProvider findings={report.findings} formulaVersion={report.formula_version}>
      <FindingsTable findings={report.findings} />
    </EvidenceProvider>,
  );
}

describe('FindingsTable', () => {
  it('lists every finding with a score and basis', () => {
    setup();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(report.findings.length + 1);
    expect(within(table).getAllByText('Observed').length).toBeGreaterThan(0);
  });

  it('filters by authority and reports the count', async () => {
    const user = userEvent.setup();
    setup();
    await user.selectOptions(screen.getByLabelText('Authority'), 'freeze-authority');
    expect(screen.getByRole('status').textContent).toBe(
      `Showing 1 of ${String(report.findings.length)}`,
    );
  });

  it('offers to clear filters when nothing matches', async () => {
    const user = userEvent.setup();
    setup();
    await user.selectOptions(screen.getByLabelText('Basis'), 'heuristic');
    expect(screen.getByText('No finding matches these filters.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('opens the evidence drawer with the recomputed score', async () => {
    const user = userEvent.setup();
    setup();
    const [button] = screen.getAllByRole('button', { name: /^Evidence for LODE-MINT-001/ });
    if (!button) throw new Error('evidence button not found');
    await user.click(button);
    expect(screen.getByText('It matches the reported score.', { exact: false })).toBeTruthy();
    expect(screen.getAllByText('getAccountInfo').length).toBeGreaterThan(0);
  });

  it('shows an explicit message when there are no findings', () => {
    render(
      <EvidenceProvider findings={[]} formulaVersion="v0.1">
        <FindingsTable findings={[]} />
      </EvidenceProvider>,
    );
    expect(screen.getByText(/No authority was found/)).toBeTruthy();
  });
});
