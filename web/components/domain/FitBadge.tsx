import type { FormatFit } from '@/lib/generated/pq-lab';

type Verdict = 'fits' | 'over' | 'violation';

function verdictOf(fit: FormatFit): Verdict {
  if (fit.violation) return 'violation';
  return fit.fits ? 'fits' : 'over';
}

const LABEL: Readonly<Record<Verdict, string>> = {
  fits: 'Fits',
  over: 'Over limit',
  violation: 'Constraint violated',
};

const COLOUR: Readonly<Record<Verdict, string>> = {
  fits: 'text-risk-low',
  over: 'text-risk-critical',
  violation: 'text-risk-elevated',
};

/** Whether a template fits a format, as label, shape and colour. Never colour alone. */
export function FitBadge({ fit }: { readonly fit: FormatFit }) {
  const verdict = verdictOf(fit);
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium ${COLOUR[verdict]}`}
      title={fit.violation ?? undefined}
    >
      <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
        {verdict === 'over' ? (
          <path d="M7 1 13 7 7 13 1 7Z" fill="currentColor" />
        ) : verdict === 'violation' ? (
          <path d="M7 1.5 13 12H1Z" fill="currentColor" />
        ) : (
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
        )}
      </svg>
      {LABEL[verdict]}
    </span>
  );
}
