import { formatScore, riskLevel } from '@/lib/risk';
import type { RiskLevel } from '@/lib/risk';

const LABELS: Readonly<Record<RiskLevel, string>> = {
  none: 'None',
  low: 'Low',
  elevated: 'Elevated',
  high: 'High',
};

const COLOURS: Readonly<Record<RiskLevel, string>> = {
  none: 'text-muted',
  low: 'text-risk-low',
  elevated: 'text-risk-elevated',
  high: 'text-risk-critical',
};

/** Level label for a risk level. */
export function riskLabel(level: RiskLevel): string {
  return LABELS[level];
}

/** Shape that marks a risk level without colour: circle, triangle, diamond. */
export function RiskMarker({ level }: { readonly level: RiskLevel }) {
  // Distinct shapes so the level is readable without colour: circle, triangle, diamond.
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
      {level === 'high' ? (
        <path d="M7 1 13 7 7 13 1 7Z" fill="currentColor" />
      ) : level === 'elevated' ? (
        <path d="M7 1.5 13 12H1Z" fill="currentColor" />
      ) : (
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      )}
    </svg>
  );
}

/** Risk level as label, shape and colour, with the score on the 0 to 100 display scale. */
export function RiskBadge({ scoreBp }: { readonly scoreBp: number }) {
  const level = riskLevel(scoreBp);
  return (
    <span className={`inline-flex items-center gap-2 font-medium ${COLOURS[level]}`}>
      <RiskMarker level={level} />
      <span>{LABELS[level]}</span>
      <span className="font-mono tabular-nums">{formatScore(scoreBp)}</span>
    </span>
  );
}
