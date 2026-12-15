import { RiskMarker } from '@/components/domain/RiskBadge';
import { Card, CardContent } from '@/components/ui/card';
import { formatBytes } from '@/lib/format';
import { formatScore, riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';
import type { DataMode } from '@/components/domain/ReportMeta';
import type { KeyStats } from '@/lib/report-stats';
import type { ReactNode } from 'react';

interface KpiStripProps {
  readonly findings: readonly Finding[];
  readonly keys: KeyStats;
  /** Smallest measured post-quantum signature, from the recorded lab data. `null` when missing. */
  readonly smallestPq: { readonly name: string; readonly bytes: number } | null;
  readonly slot: number;
  readonly cluster: string;
  readonly mode: DataMode;
}

const LEVEL_TEXT = {
  none: 'text-muted-foreground',
  low: 'text-risk-low',
  elevated: 'text-risk-elevated',
  high: 'text-risk-critical',
} as const;

/** Four figures at the top of a report. Each is computed from the report or from measured lab data. */
export function KpiStrip({ findings, keys, smallestPq, slot, cluster, mode }: KpiStripProps) {
  const top = findings.reduce<Finding | null>(
    (best, finding) => (best === null || finding.score > best.score ? finding : best),
    null,
  );
  const level = top ? riskLevel(top.score) : 'none';
  return (
    <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label="Top risk score" note={top ? top.id : 'No authority found'}>
        {top ? (
          <span className={`flex items-center gap-2 ${LEVEL_TEXT[level]}`}>
            <RiskMarker level={level} />
            <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {formatScore(top.score)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground text-xl sm:text-2xl">None</span>
        )}
      </Tile>
      <Tile
        label="Authorities found"
        note={
          keys.ed25519Keys > 0
            ? `${String(keys.ed25519Keys)} distinct Ed25519 ${keys.ed25519Keys === 1 ? 'key' : 'keys'}`
            : `${String(keys.programDerived)} program-derived`
        }
      >
        <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
          {findings.length}
        </span>
      </Tile>
      <Tile
        label="Smallest PQ signature"
        note={smallestPq ? `${smallestPq.name}, measured` : 'Unavailable: no lab data'}
      >
        {smallestPq ? (
          <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
            {formatBytes(smallestPq.bytes)}
          </span>
        ) : (
          <span className="text-muted-foreground text-xl sm:text-2xl">Unavailable</span>
        )}
      </Tile>
      <Tile label="Snapshot slot" note={`${cluster}, ${mode === 'recorded' ? 'recorded' : 'live'}`}>
        <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
          {slot.toLocaleString('en-US')}
        </span>
      </Tile>
    </section>
  );
}

/** One framed figure: a label, the value and a note on where it comes from. */
export function Tile({
  label,
  note,
  children,
}: {
  readonly label: string;
  readonly note: string;
  readonly children: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <p className="text-muted-foreground text-sm">{label}</p>
        {children}
        <p className="text-muted-foreground truncate text-xs">{note}</p>
      </CardContent>
    </Card>
  );
}
