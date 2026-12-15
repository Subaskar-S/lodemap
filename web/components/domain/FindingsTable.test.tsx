// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { FindingsTable } from '@/components/domain/FindingsTable';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { parseReport } from '@/lib/report';

const report = parseReport(usdcReport);

function setup(findings = report.findings, onReset = vi.fn()) {
  render(
    <EvidenceProvider findings={report.findings} formulaVersion={report.formula_version}>
      <FindingsTable findings={findings} total={report.findings.length} onReset={onReset} />
    </EvidenceProvider>,
  );
  return onReset;
}

describe('FindingsTable', () => {
  it('lists every finding with a score and basis', () => {
    setup();
    const table = screen.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(
      report.findings.length + 1,
    );
    expect(within(table).getAllByText('Observed', { exact: false }).length).toBeGreaterThan(0);
  });

  it('offers to clear filters when nothing matches', async () => {
    const user = userEvent.setup();
    const onReset = setup([]);
    expect(screen.getByText('No finding matches these filters.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onReset).toHaveBeenCalledOnce();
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

  it('shows an explicit message when the report has no findings', () => {
    render(
      <EvidenceProvider findings={[]} formulaVersion="v0.1">
        <FindingsTable findings={[]} total={0} onReset={vi.fn()} />
      </EvidenceProvider>,
    );
    expect(screen.getByText(/No authority was found/)).toBeTruthy();
  });
});
