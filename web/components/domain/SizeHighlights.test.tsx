// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SizeHighlights, multipleOf } from '@/components/domain/SizeHighlights';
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
});
