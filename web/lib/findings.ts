import { describeControl } from '@/lib/labels';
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

/** Fewest identical findings that are folded into one group row. */
export const MIN_GROUP_SIZE = 3;

/** One or more findings that the table shows together. */
export interface FindingGroup {
  /** Role, score, basis and control shared by every finding in the group. */
  readonly key: string;
  readonly findings: readonly Finding[];
}

/** What makes two findings read the same in the table: role, score, basis and control. */
function similarityKey(finding: Finding): string {
  return JSON.stringify([
    finding.authority.role,
    finding.score,
    finding.basis,
    describeControl(finding.authority.control),
  ]);
}

/**
 * Folds findings that read the same into one group, so ten identical rows become one row with a
 * count. Only neighbours are folded, so the order of the input never changes. A run shorter than
 * `MIN_GROUP_SIZE` stays as single findings. Every finding appears exactly once in the output.
 */
export function groupSimilar(findings: readonly Finding[]): FindingGroup[] {
  const runs: { key: string; findings: Finding[] }[] = [];
  for (const finding of findings) {
    const key = similarityKey(finding);
    const last = runs.at(-1);
    if (last?.key === key) {
      last.findings.push(finding);
    } else {
      runs.push({ key, findings: [finding] });
    }
  }
  return runs.flatMap((run) =>
    run.findings.length >= MIN_GROUP_SIZE
      ? [run]
      : run.findings.map((finding) => ({ key: `${run.key}:${finding.id}`, findings: [finding] })),
  );
}
