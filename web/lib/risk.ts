/** Score in basis points from which a finding is `high`. Matches the SARIF `error` level. */
export const HIGH_FROM_BP = 7_000;
/** Score in basis points from which a finding is `elevated`. Matches the SARIF `warning` level. */
export const ELEVATED_FROM_BP = 4_000;

export type RiskLevel = 'none' | 'low' | 'elevated' | 'high';

/** Maps a score in basis points to a risk level. Thresholds match the CLI and SARIF output. */
export function riskLevel(scoreBp: number): RiskLevel {
  assertBasisPoints(scoreBp);
  if (scoreBp >= HIGH_FROM_BP) return 'high';
  if (scoreBp >= ELEVATED_FROM_BP) return 'elevated';
  if (scoreBp > 0) return 'low';
  return 'none';
}

/**
 * Formats basis points on the 0 to 100 display scale with one decimal, for example `76.5`.
 * Integer math only, and truncation, to match the Rust report renderer.
 */
export function formatScore(scoreBp: number): string {
  assertBasisPoints(scoreBp);
  return `${String(Math.trunc(scoreBp / 100))}.${String(Math.trunc((scoreBp % 100) / 10))}`;
}

/** Formats basis points as a percentage with up to two decimals, for example `85%` or `12.5%`. */
export function formatPercent(bp: number): string {
  assertBasisPoints(bp);
  const whole = Math.trunc(bp / 100);
  const fraction = bp % 100;
  if (fraction === 0) return `${String(whole)}%`;
  const digits = String(fraction).padStart(2, '0').replace(/0$/, '');
  return `${String(whole)}.${digits}%`;
}

/**
 * Recomputes a score from its three factors with formula v0.1:
 * `role_weight * control_factor * value_factor / 10000^2`, rounded down, integers only.
 * The report shows this next to the stored score so a reader can check it.
 */
export function recomputeScore(
  roleWeight: number,
  controlFactor: number,
  valueFactor: number,
): number {
  assertBasisPoints(roleWeight);
  assertBasisPoints(controlFactor);
  assertBasisPoints(valueFactor);
  // The product is at most 10^12, far below 2^53, so the arithmetic is exact.
  return Math.floor((roleWeight * controlFactor * valueFactor) / 100_000_000);
}

function assertBasisPoints(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 10_000) {
    throw new RangeError(
      `basis points must be an integer from 0 to 10000, received ${String(value)}`,
    );
  }
}
