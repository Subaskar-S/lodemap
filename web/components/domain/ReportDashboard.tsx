import { RiskBadge } from '@/components/domain/RiskBadge';
import { RiskDonut } from '@/components/domain/RiskDonut';
import { basisCounts, summarize } from '@/lib/summary';
import type { Finding } from '@/lib/generated/report';
import type { KeyStats } from '@/lib/report-stats';
import type { ReactNode } from 'react';

interface ReportDashboardProps {
  readonly findings: readonly Finding[];
  readonly keys: KeyStats;
}

/**
 * The numbers of a report at a glance: findings by risk level, the highest score, and how many
 * distinct keys and program-derived authorities sit behind them. Every figure is computed from the
 * findings, none is typed in.
 */
export function ReportDashboard({ findings, keys }: ReportDashboardProps) {
  const { counts, top } = summarize(findings);
  const basis = basisCounts(findings);
  return (
    <div className="border-line bg-panel flex flex-col gap-6 rounded border p-5">
      <RiskDonut counts={counts} />
      <dl className="border-line grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-5 text-sm sm:grid-cols-4">
        <Stat label="Highest score">
          {top ? <RiskBadge scoreBp={top.score} /> : <span className="text-muted">None</span>}
        </Stat>
        <Stat label="Distinct Ed25519 keys">
          <span className="font-mono text-lg font-semibold tabular-nums">{keys.ed25519Keys}</span>
        </Stat>
        <Stat label="Program-derived authorities">
          <span className="font-mono text-lg font-semibold tabular-nums">
            {keys.programDerived}
          </span>
        </Stat>
        <Stat label="Observed / heuristic">
          <span className="font-mono text-lg font-semibold tabular-nums">
            {basis.observed} / {basis.heuristic}
          </span>
        </Stat>
      </dl>
    </div>
  );
}

function Stat({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
