import type { Report } from '@/lib/generated/report';

type Cluster = Report['target']['cluster'];
export type DataMode = 'live' | 'recorded';

/** Names the cluster a report was read from. */
export function ClusterBadge({ cluster }: { readonly cluster: Cluster }) {
  return (
    <span className="border-line-strong inline-block rounded-sm border px-2 py-0.5 text-xs font-medium">
      Cluster: {cluster}
    </span>
  );
}

/**
 * Says whether data came from a live cluster or a recording. Recorded uses a dashed border so the
 * two are never confused, even in grayscale.
 */
export function DataModeBadge({ mode }: { readonly mode: DataMode }) {
  const recorded = mode === 'recorded';
  return (
    <span
      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-medium ${
        recorded ? 'border-line-strong border-dashed italic' : 'border-line-strong'
      }`}
    >
      Data: {recorded ? 'recorded' : 'live'}
    </span>
  );
}

interface ReportMetaProps {
  readonly cluster: Cluster;
  readonly mode: DataMode;
  readonly slot: number;
  readonly formulaVersion: string;
}

/** Cluster, data mode, slot and formula version for one report. */
export function ReportMeta({ cluster, mode, slot, formulaVersion }: ReportMetaProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <ClusterBadge cluster={cluster} />
      <DataModeBadge mode={mode} />
      <span className="border-line-strong inline-block rounded-sm border px-2 py-0.5 text-xs font-medium">
        Network: {mode === 'recorded' ? 'none (replayed from a recording)' : 'live read-only RPC'}
      </span>
      <span className="text-muted-foreground">
        Slot <span className="font-mono tabular-nums">{slot.toLocaleString('en-US')}</span>, formula{' '}
        {formulaVersion}
      </span>
    </div>
  );
}
