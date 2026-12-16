// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { ReportWorkspace } from '@/components/domain/ReportWorkspace';
import multisigReport from '@/fixtures/token-mint-multisig.report.json';
import { parseReport } from '@/lib/report';

vi.mock('@/lib/use-wide-screen', () => ({ useWideScreen: () => true }));

const report = parseReport(multisigReport);

function setup() {
  render(
    <EvidenceProvider
      findings={report.findings}
      formulaVersion={report.formula_version}
      findingBasePath="/scan/token-mint-multisig"
    >
      <ReportWorkspace target={report.target} findings={report.findings} />
    </EvidenceProvider>,
  );
}

describe('the inspector on a wide screen', () => {
  it('shows the top finding with its calculation before anything is clicked', () => {
    setup();
    const top = [...report.findings].sort((a, b) => b.score - a.score)[0];
    const region = screen.getByRole('region', { name: `Details of ${top?.id ?? ''}` });
    expect(within(region).getByText(/× .* ÷ 10,000² = /)).toBeTruthy();
    expect(screen.getByText(`Showing details for ${top?.id ?? ''}`)).toBeTruthy();
  });
  it('switches to another finding when its row is chosen, without opening a drawer', async () => {
    const user = userEvent.setup();
    setup();
    const buttons = screen.getAllByRole('button', { name: /^Evidence for / });
    const second = buttons[1];
    if (second === undefined) throw new Error('the fixture needs two findings');
    await user.click(second);
    const id = /Evidence for (\S+),/.exec(second.getAttribute('aria-label') ?? '')?.[1] ?? '';
    expect(screen.getByRole('region', { name: `Details of ${id}` })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('marks the selected marker on the map and nothing else', async () => {
    const user = userEvent.setup();
    setup();
    const markers = screen.getAllByRole('button', { name: /Show details/ });
    expect(markers.filter((m) => m.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    const target = markers[markers.length - 1];
    if (target === undefined) throw new Error('the map needs markers');
    await user.click(target);
    expect(target.getAttribute('aria-pressed')).toBe('true');
    expect(markers.filter((m) => m.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });
  it('links to the finding page when findings have pages of their own', () => {
    setup();
    expect(
      screen.getByRole('link', { name: 'Open this finding on its own page' }).getAttribute('href'),
    ).toMatch(/^\/scan\/token-mint-multisig\/finding\/LODE-/);
  });
});
