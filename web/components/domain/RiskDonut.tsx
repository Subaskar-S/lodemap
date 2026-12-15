import { RiskMarker, riskLabel } from '@/components/domain/RiskBadge';
import { DONUT_ORDER, donutSegments } from '@/lib/donut';
import type { RiskLevel } from '@/lib/risk';

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 3;

const STROKES: Readonly<Record<RiskLevel, string>> = {
  none: 'stroke-line-strong',
  low: 'stroke-risk-low',
  elevated: 'stroke-risk-elevated',
  high: 'stroke-risk-critical',
};

const TEXT: Readonly<Record<RiskLevel, string>> = {
  none: 'text-muted',
  low: 'text-risk-low',
  elevated: 'text-risk-elevated',
  high: 'text-risk-critical',
};

interface RiskDonutProps {
  /** Number of findings per risk level. */
  readonly counts: Readonly<Record<RiskLevel, number>>;
}

/**
 * Findings by risk level as a ring with the total in the middle. The legend beside it carries the
 * same numbers as text, with a shape per level, so the chart never depends on colour.
 */
export function RiskDonut({ counts }: RiskDonutProps) {
  const total = DONUT_ORDER.reduce((sum, level) => sum + counts[level], 0);
  const segments = donutSegments(counts, CIRCUMFERENCE, GAP);
  return (
    <figure className="flex items-center gap-6">
      <svg viewBox="0 0 120 120" className="size-32 shrink-0" aria-hidden="true">
        <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12" className="stroke-line" />
        {segments.map((segment) => (
          <circle
            key={segment.level}
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth="12"
            strokeDasharray={`${String(segment.length)} ${String(CIRCUMFERENCE - segment.length)}`}
            strokeDashoffset={-segment.start}
            transform="rotate(-90 60 60)"
            className={STROKES[segment.level]}
          />
        ))}
        <text
          x="60"
          y="62"
          textAnchor="middle"
          className="fill-current font-mono text-[28px] font-semibold"
        >
          {total}
        </text>
        <text x="60" y="80" textAnchor="middle" className="fill-muted text-[10px]">
          {total === 1 ? 'finding' : 'findings'}
        </text>
      </svg>
      <figcaption>
        <p className="sr-only">Findings by risk level.</p>
        <ul className="flex flex-col gap-2 text-sm">
          {DONUT_ORDER.map((level) => (
            <li key={level} className={`flex items-center gap-2 ${TEXT[level]}`}>
              <RiskMarker level={level} />
              <span className="w-20 font-medium">{riskLabel(level)}</span>
              <span className="text-text font-mono tabular-nums">{counts[level]}</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
