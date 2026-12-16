// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ScoreCalculator } from '@/components/domain/ScoreCalculator';

describe('ScoreCalculator', () => {
  it('starts with the multisig example from the recorded report: 76.5', () => {
    render(<ScoreCalculator />);
    expect(screen.getByRole('status').textContent).toContain('76.5');
    expect(screen.getByRole('status').textContent).toContain(
      '9,000 × 8,500 × 10,000 ÷ 10,000² = 76.5',
    );
  });
  it('raises the score to 90.0 when the multisig is replaced by one key', async () => {
    const user = userEvent.setup();
    render(<ScoreCalculator />);
    await user.selectOptions(screen.getByLabelText('Who controls it'), 'direct-key');
    expect(screen.getByRole('status').textContent).toContain(
      '9,000 × 10,000 × 10,000 ÷ 10,000² = 90.0',
    );
    expect(screen.queryByLabelText('Signatures required')).toBeNull();
  });
  it('lowers the score as more signatures are required, up to the cap', async () => {
    const user = userEvent.setup();
    render(<ScoreCalculator />);
    await user.selectOptions(screen.getByLabelText('Signatures required'), '4');
    expect(screen.getByRole('status').textContent).toContain(
      '9,000 × 6,000 × 10,000 ÷ 10,000² = 54.0',
    );
  });
  it('asks for a balance only for a role that depends on one', async () => {
    const user = userEvent.setup();
    render(<ScoreCalculator />);
    expect(screen.queryByLabelText('SOL balance that was read')).toBeNull();
    await user.selectOptions(screen.getByLabelText('Role of the authority'), 'wallet-key');
    await user.selectOptions(screen.getByLabelText('Who controls it'), 'direct-key');
    await user.selectOptions(screen.getByLabelText('SOL balance that was read'), '10000');
    expect(screen.getByRole('status').textContent).toContain('80.0');
  });
  it('scores an immutable authority at zero', async () => {
    const user = userEvent.setup();
    render(<ScoreCalculator />);
    await user.selectOptions(screen.getByLabelText('Who controls it'), 'immutable');
    expect(screen.getByRole('status').textContent).toContain('0.0');
  });
  it('says a multisig of Ed25519 keys is not quantum immunity', () => {
    render(<ScoreCalculator />);
    expect(screen.getByRole('status').textContent).toContain('is not quantum immunity');
  });
});
