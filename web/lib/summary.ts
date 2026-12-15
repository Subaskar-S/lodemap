import { riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';
import type { RiskLevel } from '@/lib/risk';

export interface ReportSummaryData {
  /** Number of findings per risk level. */
  readonly counts: Readonly<Record<RiskLevel, number>>;
  /** The finding with the highest score. The first one wins on a tie, so the result is stable. */
  readonly top: Finding | null;
}

/** Counts findings per risk level and picks the highest-scoring one. */
export function summarize(findings: readonly Finding[]): ReportSummaryData {
  const counts: Record<RiskLevel, number> = { none: 0, low: 0, elevated: 0, high: 0 };
  let top: Finding | null = null;
  for (const finding of findings) {
    counts[riskLevel(finding.score)] += 1;
    if (top === null || finding.score > top.score) top = finding;
  }
  return { counts, top };
}

/** Number of findings per basis. `observed` was seen on-chain, `heuristic` was inferred. */
export function basisCounts(findings: readonly Finding[]): {
  readonly observed: number;
  readonly heuristic: number;
} {
  let observed = 0;
  let heuristic = 0;
  for (const finding of findings) {
    if (finding.basis === 'observed') observed += 1;
    else heuristic += 1;
  }
  return { observed, heuristic };
}
