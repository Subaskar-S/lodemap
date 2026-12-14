// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ScanProblem, describeProblem } from '@/components/domain/ScanProblem';

const ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

describe('describeProblem', () => {
  it('names the cluster for a missing account', () => {
    expect(describeProblem({ kind: 'not_found' }, 'devnet').title).toContain('devnet');
  });

  it('shows the wait time for a rate limit', () => {
    const message = describeProblem(
      { kind: 'rate_limited', retryAfterSeconds: 30 },
      'mainnet-beta',
    );
    expect(message.body).toContain('30 seconds');
    expect(message.retry).toBe(true);
  });

  it('does not offer a retry when it cannot help', () => {
    expect(describeProblem({ kind: 'unconfigured' }, 'mainnet-beta').retry).toBe(false);
    expect(describeProblem({ kind: 'bad_response', problems: ['x'] }, 'mainnet-beta').retry).toBe(
      false,
    );
  });
});

describe('ScanProblem', () => {
  it('offers the other cluster when the account is not found', () => {
    render(
      <ScanProblem problem={{ kind: 'not_found' }} address={ADDRESS} cluster="mainnet-beta" />,
    );
    const link = screen.getByRole('link', { name: 'Scan on devnet' });
    expect(link.getAttribute('href')).toBe(`/scan/live?address=${ADDRESS}&cluster=devnet`);
  });

  it('offers a retry for a timeout and always a way back', () => {
    render(<ScanProblem problem={{ kind: 'timeout' }} address={ADDRESS} cluster="mainnet-beta" />);
    expect(screen.getByRole('link', { name: 'Retry this scan' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to the recorded reports' })).toBeTruthy();
  });
});
