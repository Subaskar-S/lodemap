import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBytes, multipleOf } from '@/lib/format';
import { HIGHLIGHT_LABELS, benchRowFor, formatDuration, schemeHighlights } from '@/lib/pq-lab';
import type { LabData, SizeRow } from '@/lib/generated/pq-lab';

interface SchemeCardsProps {
  readonly data: LabData;
  /** Date the data was recorded, shown with the timings. */
  readonly recordedOn: string;
}

function SchemeCard({
  row,
  data,
  baseline,
  highlights,
}: {
  readonly row: SizeRow;
  readonly data: LabData;
  readonly baseline: SizeRow | undefined;
  readonly highlights: readonly (keyof typeof HIGHLIGHT_LABELS)[];
}) {
  const bench = benchRowFor(data, row.scheme);
  const isBaseline = row.scheme === 'ed25519';
  return (
    <li className="flex min-w-0">
      <Card
        role="group"
        aria-label={row.name}
        className="hover:border-primary/50 w-full transition-colors duration-150"
      >
        <CardHeader className="gap-2">
          <CardTitle className="text-base">{row.name}</CardTitle>
          <div className="flex min-h-[3.25rem] flex-wrap content-start gap-1.5">
            <Badge variant="outline">{isBaseline ? 'Today, not post-quantum' : row.standard}</Badge>
            {isBaseline ? null : (
              <Badge variant="outline" className={row.status === 'draft' ? 'border-dashed' : ''}>
                {row.status === 'final' ? 'Final standard' : 'Draft standard'}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-mono tabular-nums">
            <dt className="text-muted-foreground font-sans">Signature</dt>
            <dd className="text-right">
              {formatBytes(row.signature_len)}
              {baseline ? (
                <span className="text-muted-foreground block text-xs">
                  {isBaseline
                    ? 'the baseline'
                    : `${multipleOf(row.signature_len, baseline.signature_len)} Ed25519`}
                </span>
              ) : null}
            </dd>
            <dt className="text-muted-foreground font-sans">Public key</dt>
            <dd className="text-right">{formatBytes(row.public_key_len)}</dd>
            {bench ? (
              <>
                <dt className="text-muted-foreground font-sans">Verify, median</dt>
                <dd className="text-right">{formatDuration(bench.verify.median_ns)}</dd>
                <dt className="text-muted-foreground font-sans">Sign, median</dt>
                <dd className="text-right">{formatDuration(bench.sign.median_ns)}</dd>
                <dt className="text-muted-foreground font-sans">Key generation, median</dt>
                <dd className="text-right">{formatDuration(bench.keygen.median_ns)}</dd>
              </>
            ) : null}
          </dl>
          {bench ? null : (
            <p className="text-muted-foreground text-xs">Timings unavailable for this scheme.</p>
          )}
          {highlights.length > 0 ? (
            <div className="mt-auto flex flex-wrap gap-1.5">
              {highlights.map((highlight) => (
                <Badge key={highlight}>{HIGHLIGHT_LABELS[highlight]}</Badge>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </li>
  );
}

/**
 * One card per scheme with its measured sizes and timings. A highlight badge appears only where
 * the recorded data shows one clear winner among the post-quantum schemes. Nothing is hand-written.
 */
export function SchemeCards({ data, recordedOn }: SchemeCardsProps) {
  const highlights = schemeHighlights(data);
  const baseline = data.sizes.find((row) => row.scheme === 'ed25519');
  const ordered = [
    ...data.sizes.filter((row) => row.scheme === 'ed25519'),
    ...data.sizes.filter((row) => row.scheme !== 'ed25519'),
  ];
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ordered.map((row) => (
          <SchemeCard
            key={row.scheme}
            row={row}
            data={data}
            baseline={baseline}
            highlights={highlights.get(row.scheme) ?? []}
          />
        ))}
      </ul>
      <p className="text-muted-foreground max-w-[80ch] text-sm">
        Badges compare the three post-quantum schemes with each other, and only where one scheme is
        clearly ahead.
        {data.bench
          ? ` Timings are medians of ${String(data.bench.iterations)} runs on ${data.bench.machine}, ${data.bench.build} build, recorded ${recordedOn}. They compare schemes on one machine and are not Solana validator performance.`
          : ' Timings are unavailable.'}
      </p>
    </div>
  );
}
