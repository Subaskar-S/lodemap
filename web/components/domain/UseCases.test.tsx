// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UseCases } from '@/components/domain/UseCases';

describe('UseCases', () => {
  it('shows four groups, each named by its title', () => {
    render(<UseCases />);
    for (const name of ['Website', 'Command line', 'GitHub Action', 'HTTP API']) {
      expect(screen.getByRole('group', { name })).toBeTruthy();
    }
  });
  it('gives every way a copy button', () => {
    render(<UseCases />);
    expect(screen.getByRole('button', { name: 'Copy Command line example' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy GitHub Action example' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy Website example' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy HTTP API example' })).toBeTruthy();
  });
  it('opens links outside the site in a new tab and says so', () => {
    render(<UseCases />);
    const group = screen.getByRole('group', { name: 'Command line' });
    const link = within(group).getByRole('link', { name: /CLI guide/ });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.textContent).toContain('opens in a new tab');
  });
  it('shows the state of each way in words', () => {
    render(<UseCases />);
    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('Tested locally, not yet run on GitHub')).toBeTruthy();
  });
});
