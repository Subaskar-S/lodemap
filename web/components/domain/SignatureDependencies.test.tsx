// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SignatureDependencies } from '@/components/domain/SignatureDependencies';
import { AuthorityMapView } from '@/components/domain/AuthorityMapView';
import program from '@/fixtures/upgradeable-program.report.json';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import { parseReport } from '@/lib/report';

const report = parseReport(program);

describe('SignatureDependencies', () => {
  it('shows each check with its basis and keeps the engine wording', () => {
    render(
      <SignatureDependencies dependencies={report.signature_dependencies} cluster="mainnet-beta" />,
    );
    expect(screen.getByText('Observed')).toBeTruthy();
    expect(screen.getByText('Heuristic')).toBeTruthy();
    expect(screen.getByText(/It does not show that the program uses the result/)).toBeTruthy();
    expect(
      screen.getByText(/a match does not show that the program verifies signatures/),
    ).toBeTruthy();
  });

  it('says they are not part of any score', () => {
    render(
      <SignatureDependencies dependencies={report.signature_dependencies} cluster="mainnet-beta" />,
    );
    expect(screen.getByText(/not part of any score/)).toBeTruthy();
  });

  it('links example transactions to the explorer in new tabs without opener access', () => {
    render(
      <SignatureDependencies dependencies={report.signature_dependencies} cluster="mainnet-beta" />,
    );
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/explorer\.solana\.com\/tx\//);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('shows no links on a custom cluster', () => {
    render(<SignatureDependencies dependencies={report.signature_dependencies} cluster="custom" />);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});

describe('AuthorityMapView without a handler', () => {
  it('is a picture with a text alternative and no buttons', () => {
    const rich = parseReport(token2022);
    render(<AuthorityMapView target={rich.target} findings={rich.findings} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('11 authorities');
  });

  it('shows short ids when there are many markers', () => {
    const rich = parseReport(token2022);
    render(<AuthorityMapView target={rich.target} findings={rich.findings} />);
    expect(screen.getByText('EXT-001')).toBeTruthy();
  });
});
