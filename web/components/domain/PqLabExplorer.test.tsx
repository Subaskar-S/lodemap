// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BenchTable } from '@/components/domain/BenchTable';
import { PqLabExplorer } from '@/components/domain/PqLabExplorer';
import { SizeTable } from '@/components/domain/SizeTable';
import { loadRecordedLab } from '@/lib/pq-lab-data';

const { data } = loadRecordedLab();

describe('PqLabExplorer', () => {
  it('always shows the modelling assumptions with the chart', () => {
    render(<PqLabExplorer data={data} />);
    expect(screen.getByRole('note').textContent).toContain('not a Solana specification');
  });

  it('shows all three models and the baseline', () => {
    render(<PqLabExplorer data={data} />);
    expect(screen.getByRole('heading', { name: /Today: Ed25519/ })).toBeTruthy();
    for (const letter of ['A', 'B', 'C']) {
      expect(screen.getByRole('heading', { name: new RegExp(`^Model ${letter}:`) })).toBeTruthy();
    }
  });

  it('gives every bar a text alternative', () => {
    render(<PqLabExplorer data={data} />);
    const bars = screen.getAllByRole('img');
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) expect(bar.getAttribute('aria-label')).toMatch(/version 1 size/);
  });

  it('has a table with the same rows as the chart', () => {
    render(<PqLabExplorer data={data} />);
    const first = data.fits[0];
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength((first?.rows.length ?? 0) + 1);
  });

  it('switches template', async () => {
    const user = userEvent.setup();
    render(<PqLabExplorer data={data} />);
    const second = data.fits[1];
    if (!second) throw new Error('fixture has one template');
    await user.selectOptions(screen.getByLabelText('Transaction template'), second.template.name);
    expect(screen.getByText(/Illustrative counts/).textContent).toContain(
      `${String(second.template.addresses)} addresses`,
    );
  });
});

describe('SizeTable', () => {
  it('says that measured sizes match the standards', () => {
    render(<SizeTable rows={data.sizes} />);
    expect(screen.getAllByText('Matches the standard')).toHaveLength(data.sizes.length);
  });
});

describe('BenchTable', () => {
  it('names the machine, build and libraries next to the numbers', () => {
    if (!data.bench) throw new Error('fixture has no timings');
    render(<BenchTable data={data} bench={data.bench} />);
    expect(screen.getByText(data.bench.machine)).toBeTruthy();
    expect(screen.getByText(/not Solana validator performance/)).toBeTruthy();
  });

  it('warns about a debug build', () => {
    if (!data.bench) throw new Error('fixture has no timings');
    render(<BenchTable data={data} bench={{ ...data.bench, build: 'debug' }} />);
    expect(screen.getByRole('alert').textContent).toContain('not representative');
  });
});
