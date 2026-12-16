// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SchemeCards } from '@/components/domain/SchemeCards';
import { loadRecordedLab } from '@/lib/pq-lab-data';

const { data } = loadRecordedLab();

describe('SchemeCards', () => {
  it('shows one card per scheme, with the baseline first', () => {
    render(<SchemeCards data={data} />);
    const names = screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'));
    expect(names).toEqual(
      data.sizes.map((row) => row.name).sort((a) => (a === 'Ed25519' ? -1 : 0)),
    );
  });
  it('puts the highlights where the recorded numbers put them', () => {
    render(<SchemeCards data={data} />);
    const falcon = screen.getByRole('group', { name: 'Falcon-512 (draft)' });
    expect(within(falcon).getByText('Smallest signature')).toBeTruthy();
    expect(within(falcon).getByText('Fastest to verify')).toBeTruthy();
    expect(within(falcon).getByText('Draft standard')).toBeTruthy();
    const slh = screen.getByRole('group', { name: 'SLH-DSA-SHA2-128s' });
    expect(within(slh).getByText('Smallest public key')).toBeTruthy();
    const ml = screen.getByRole('group', { name: 'ML-DSA-44' });
    expect(within(ml).queryByText('Fastest to verify')).toBeNull();
  });
  it('gives the baseline no highlight and says it is not post-quantum', () => {
    render(<SchemeCards data={data} />);
    const ed = screen.getByRole('group', { name: 'Ed25519' });
    expect(within(ed).getByText('Today, not post-quantum')).toBeTruthy();
    expect(within(ed).queryByText(/Smallest|Fastest/)).toBeNull();
  });
  it('names the build, points to the machine details and says timings are not validator speed', () => {
    render(<SchemeCards data={data} />);
    const note = screen.getByText(/not Solana validator performance/).textContent;
    expect(note).toContain(`${data.bench?.build ?? ''} build`);
    expect(note).toContain('listed under Timings');
    expect(note).not.toContain(data.bench?.machine ?? '');
  });
  it('says timings are unavailable when none were recorded', () => {
    render(<SchemeCards data={{ ...data, bench: null }} />);
    expect(screen.getAllByText(/unavailable/i).length).toBeGreaterThan(0);
    expect(screen.queryByText('Fastest to verify')).toBeNull();
  });
});
