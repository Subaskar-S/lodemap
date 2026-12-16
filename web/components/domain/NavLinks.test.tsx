// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { isCurrent, NavLinks } from '@/components/domain/NavLinks';

const pathname = vi.hoisted(() => ({ value: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));

describe('isCurrent', () => {
  it('treats the home page and report pages as the scan area', () => {
    expect(isCurrent('/', '/')).toBe(true);
    expect(isCurrent('/', '/scan/live')).toBe(true);
    expect(isCurrent('/', '/lab')).toBe(false);
  });
  it('matches a section and its children only', () => {
    expect(isCurrent('/lab', '/lab')).toBe(true);
    expect(isCurrent('/lab', '/lab/fit')).toBe(true);
    expect(isCurrent('/lab', '/laboratory')).toBe(false);
  });
});

describe('NavLinks', () => {
  it('marks only the page being shown', () => {
    pathname.value = '/method';
    render(<NavLinks />);
    expect(screen.getByRole('link', { name: 'Method' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Scan' }).hasAttribute('aria-current')).toBe(false);
  });
});
