// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddressInput } from '@/components/domain/AddressInput';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const OTHER = '11111111111111111111111111111111';

describe('AddressInput', () => {
  it('names the bad character when the text is not base58', async () => {
    const user = userEvent.setup();
    render(<AddressInput recordedPaths={{}} />);
    await user.type(screen.getByLabelText('Solana address'), `0${MINT}`);
    await user.tab();
    expect(screen.getByRole('alert').textContent).toContain('"0"');
  });

  it('opens the recorded report for a known address', async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<AddressInput recordedPaths={{ [MINT]: '/scan/example-mint' }} />);
    await user.type(screen.getByLabelText('Solana address'), MINT);
    await user.click(screen.getByRole('button', { name: 'Scan address' }));
    expect(push).toHaveBeenCalledWith('/scan/example-mint');
  });

  it('says live scanning is unavailable for a valid address without a recording', async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<AddressInput recordedPaths={{ [MINT]: '/scan/example-mint' }} />);
    await user.type(screen.getByLabelText('Solana address'), OTHER);
    await user.click(screen.getByRole('button', { name: 'Scan address' }));
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('Live scanning is not available');
  });

  it('asks for an address when the field is empty', async () => {
    const user = userEvent.setup();
    render(<AddressInput recordedPaths={{}} />);
    await user.click(screen.getByRole('button', { name: 'Scan address' }));
    expect(push).not.toHaveBeenCalled();
  });
  it('opens a live scan with the chosen cluster when the server has an API', async () => {
    const user = userEvent.setup();
    push.mockClear();
    render(<AddressInput recordedPaths={{ [MINT]: '/scan/example-mint' }} liveEnabled />);
    await user.selectOptions(screen.getByLabelText('Cluster'), 'devnet');
    await user.type(screen.getByLabelText('Solana address'), MINT);
    await user.click(screen.getByRole('button', { name: 'Scan address' }));
    expect(push).toHaveBeenCalledWith(`/scan/live?address=${MINT}&cluster=devnet`);
  });
  it('shows no cluster choice when live scanning is off', () => {
    render(<AddressInput recordedPaths={{}} />);
    expect(screen.queryByLabelText('Cluster')).toBeNull();
  });
});
