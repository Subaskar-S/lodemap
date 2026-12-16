// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HomeHero } from '@/components/domain/HomeHero';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const data = {
  liveEnabled: true,
  recordedPaths: {},
  samples: [{ id: 'token-2022-mint', label: 'Token-2022 mint' }],
};

describe('HomeHero', () => {
  it('has one h1 that names the job', () => {
    render(<HomeHero data={data} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Scan a Solana address',
    );
  });
  it('explains what you get in three items', () => {
    render(<HomeHero data={data} />);
    expect(screen.getByText('Which keys control it')).toBeTruthy();
    expect(screen.getByText('How exposed each one is')).toBeTruthy();
    expect(screen.getByText('What to migrate first')).toBeTruthy();
  });
  it('offers each recorded sample as a link to its report', () => {
    render(<HomeHero data={data} />);
    expect(screen.getByRole('link', { name: 'Token-2022 mint' }).getAttribute('href')).toBe(
      '/scan/token-2022-mint',
    );
  });
  it('does not claim a quantum computer breaks Ed25519', () => {
    render(<HomeHero data={data} />);
    expect(document.body.textContent.toLowerCase()).not.toMatch(
      /can break|is broken|breaks ed25519/,
    );
  });
});
