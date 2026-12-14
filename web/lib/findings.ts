import type { Finding } from '@/lib/generated/report';

export type BasisFilter = 'all' | Finding['basis'];
export type RoleFilter = 'all' | Finding['authority']['role'];
export type SortDirection = 'desc' | 'asc';

export interface FindingsView {
  readonly basis: BasisFilter;
  readonly role: RoleFilter;
  readonly direction: SortDirection;
}

/** Default view: everything, highest score first, as the engine returns it. */
export const DEFAULT_VIEW: FindingsView = { basis: 'all', role: 'all', direction: 'desc' };

/**
 * Filters findings by basis and role, then sorts by score. Ties break on the finding id, so the
 * order is the same on every run. The input is not changed.
 */
export function viewFindings(findings: readonly Finding[], view: FindingsView): Finding[] {
  const sign = view.direction === 'desc' ? -1 : 1;
  return findings
    .filter((f) => view.basis === 'all' || f.basis === view.basis)
    .filter((f) => view.role === 'all' || f.authority.role === view.role)
    .sort((a, b) => sign * (a.score - b.score) || a.id.localeCompare(b.id));
}

/** Roles present in a list of findings, in first-seen order, for the role filter. */
export function rolesPresent(findings: readonly Finding[]): Finding['authority']['role'][] {
  return [...new Set(findings.map((f) => f.authority.role))];
}
