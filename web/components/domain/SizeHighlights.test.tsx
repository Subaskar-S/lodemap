// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SizeHighlights } from '@/components/domain/SizeHighlights';
import { multipleOf } from '@/lib/format';
import { loadRecordedLab } from '@/lib/pq-lab-data';

describe('multipleOf', () => {
  it('uses integer math with one decimal', () => {
    expect(multipleOf(64, 64)).toBe('1.0x');
    expect(multipleOf(2420, 64)).toBe('37.8x');
    expect(multipleOf(7856, 64)).toBe('122.8x');
  });
  it('rejects a zero baseline', () => {
    expect(() => multipleOf(10, 0)).toThrow(RangeError);
  });
});

describe('SizeHighlights', () => {
  const { data } = loadRecordedLab();
  it('shows each measured signature size and the limit comparison', () => {
    render(<SizeHighlights rows={data.sizes} legacyLimit={1232} />);
    expect(screen.getByText('2,420 B')).toBeTruthy();
    expect(screen.getByText('7,856 B')).toBeTruthy();
    expect(screen.getAllByText('Larger than the limit').length).toBe(2);
    expect(screen.getAllByText('Smaller than the limit').length).toBe(2);
  });
  it('renders nothing without an Ed25519 baseline', () => {
    const { container } = render(
      <SizeHighlights rows={data.sizes.filter((r) => r.scheme !== 'ed25519')} legacyLimit={1232} />,
    );
    expect(container.innerHTML).toBe('');
  });
  it('switches the comparison between the legacy and the version 1 limit', async () => {
    const user = userEvent.setup();
    render(<SizeHighlights rows={data.sizes} legacyLimit={1232} v1Limit={4096} />);
    expect(screen.getByRole('status').textContent).toContain('1 of 3 post-quantum');
    expect(screen.getByRole('status').textContent).toContain('1,232 B');
    await user.click(screen.getByRole('radio', { name: /Transaction v1 limit/ }));
    expect(screen.getByRole('status').textContent).toContain('2 of 3 post-quantum');
    expect(screen.getByRole('status').textContent).toContain('4,096 B');
    expect(screen.getAllByText('Larger than the limit').length).toBe(1);
  });
  it('shows no switch without a version 1 limit', () => {
    render(<SizeHighlights rows={data.sizes} legacyLimit={1232} />);
    expect(screen.queryByRole('radio')).toBeNull();
  });
});
