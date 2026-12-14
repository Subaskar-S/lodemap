// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AuthorityMap } from '@/components/domain/AuthorityMap';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import { parseReport } from '@/lib/report';

const report = parseReport(usdcReport);

function setup() {
  render(
    <EvidenceProvider findings={report.findings} formulaVersion={report.formula_version}>
      <AuthorityMap target={report.target} findings={report.findings} />
    </EvidenceProvider>,
  );
}

describe('AuthorityMap', () => {
  it('has one named marker per finding and a text summary', () => {
    setup();
    for (const finding of report.findings) {
      expect(screen.getByRole('button', { name: new RegExp(finding.id) })).toBeTruthy();
    }
    expect(screen.getByText(/authorities around the scanned address/)).toBeTruthy();
  });

  it('says that marker size is not measured when no balance was read', () => {
    setup();
    expect(screen.getByText(/All markers have the same size/)).toBeTruthy();
  });

  it('opens the evidence with the keyboard', async () => {
    const user = userEvent.setup();
    setup();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('opens the evidence on click', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: /LODE-FRZ-001/ }));
    expect(screen.getByRole('heading', { name: 'Freeze authority' })).toBeTruthy();
  });
});
