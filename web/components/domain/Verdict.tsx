import { RiskMarker } from '@/components/domain/RiskBadge';
import { verdictOf } from '@/lib/verdict';
import type { Finding } from '@/lib/generated/report';

const LEVEL_TEXT = {
  none: 'text-muted-foreground',
  low: 'text-risk-low',
  elevated: 'text-risk-elevated',
  high: 'text-risk-critical',
} as const;

const LEVEL_WORD = { none: 'None', low: 'Low', elevated: 'Elevated', high: 'High' } as const;

/**
 * The first thing on a report: which authority to review first and why, in one sentence. It is
 * computed from the findings, so it never says more than the report does.
 */
export function Verdict({ findings }: { readonly findings: readonly Finding[] }) {
  const verdict = verdictOf(findings);
  if (verdict === null) return null;
  return (
    <p className="border-line-strong flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border px-3 py-2 text-sm sm:text-base">
      <span className="font-semibold">Review first:</span>
      <span>
        {verdict.role} <span className="font-mono text-xs">{verdict.findingId}</span>,{' '}
        {verdict.control.toLowerCase()}.
      </span>
      <span className={`flex items-center gap-1.5 font-semibold ${LEVEL_TEXT[verdict.level]}`}>
        <RiskMarker level={verdict.level} />
        {LEVEL_WORD[verdict.level]} <span className="font-mono tabular-nums">{verdict.score}</span>
        <span className="text-muted-foreground font-normal"> of 100.</span>
      </span>
      {verdict.others > 0 ? (
        <span className="text-muted-foreground">
          {verdict.others} other {verdict.others === 1 ? 'authority follows' : 'authorities follow'}{' '}
          in the plan.
        </span>
      ) : null}
    </p>
  );
}
