// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import { Verdict } from '@/components/domain/Verdict';
import { parseReport } from '@/lib/report';

describe('Verdict', () => {
  it('names the authority to review first with its score', () => {
    render(<Verdict findings={parseReport(token2022).findings} />);
    expect(screen.getByText('Review first:')).toBeTruthy();
    expect(screen.getByText('LODE-MINT-001')).toBeTruthy();
    expect(screen.getByText(/10 other authorities follow in the plan/)).toBeTruthy();
  });

  it('renders nothing without findings', () => {
    const { container } = render(<Verdict findings={[]} />);
    expect(container.textContent).toBe('');
  });
});
