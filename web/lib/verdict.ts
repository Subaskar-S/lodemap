import { describeControl, ROLE_LABELS } from '@/lib/labels';
import { formatScore, riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';
import type { RiskLevel } from '@/lib/risk';

/** The one-line answer at the top of a report: which authority to look at first. */
export interface Verdict {
  /** Id of the highest-scoring finding. The first one wins on a tie. */
  readonly findingId: string;
  /** Plain label of its role, such as `Mint authority`. */
  readonly role: string;
  /** How it is controlled, such as `Multisig, 1 of 6`. */
  readonly control: string;
  /** Score on the 0 to 100 display scale. */
  readonly score: string;
  readonly level: RiskLevel;
  /** Findings other than the top one. */
  readonly others: number;
}

/**
 * Picks the authority to review first. Returns `null` when there are no findings or when every
 * authority is revoked, because then nothing needs migrating and the report says so elsewhere.
 */
export function verdictOf(findings: readonly Finding[]): Verdict | null {
  let top: Finding | null = null;
  for (const finding of findings) {
    if (top === null || finding.score > top.score) top = finding;
  }
  if (top === null) return null;
  if (findings.every(({ authority }) => authority.control.class === 'immutable')) return null;
  return {
    findingId: top.id,
    role: ROLE_LABELS[top.authority.role],
    control: describeControl(top.authority.control),
    score: formatScore(top.score),
    level: riskLevel(top.score),
    others: findings.length - 1,
  };
}
