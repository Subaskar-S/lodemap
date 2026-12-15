import { formatDuration, schemeName } from '@/lib/pq-lab';
import type { BenchReport, LabData, TimingSummary } from '@/lib/generated/pq-lab';

function Timing({ timing }: { readonly timing: TimingSummary }) {
  return (
    <td className="px-4 py-3 text-right align-top">
      <span className="font-mono tabular-nums">{formatDuration(timing.median_ns)}</span>
      <span className="text-muted-foreground block font-mono text-xs tabular-nums">
        {formatDuration(timing.min_ns)} to {formatDuration(timing.max_ns)}
      </span>
    </td>
  );
}

/** Recorded timings with the machine, build and library versions needed to read them. */
export function BenchTable({
  data,
  bench,
}: {
  readonly data: LabData;
  readonly bench: BenchReport;
}) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid max-w-3xl grid-cols-[8rem_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Machine</dt>
        <dd>{bench.machine}</dd>
        <dt className="text-muted-foreground">Build</dt>
        <dd>{bench.build}</dd>
        <dt className="text-muted-foreground">Runs</dt>
        <dd>
          {bench.iterations} per operation. The table shows the median, then the fastest and slowest
          run.
        </dd>
        <dt className="text-muted-foreground">Libraries</dt>
        <dd className="font-mono text-xs">
          {bench.libraries.map((lib) => `${lib.name} ${lib.version}`).join(', ')}
        </dd>
      </dl>
      {bench.build === 'debug' ? (
        <p role="alert" className="text-risk-critical text-sm">
          These timings come from a debug build and are not representative. Record them again with a
          release build.
        </p>
      ) : null}
      <div className="border-line bg-panel overflow-x-auto rounded border">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">
            Median time of key generation, signing and verification for each scheme.
          </caption>
          <thead className="border-line text-muted-foreground border-b">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Scheme
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Key generation
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Sign
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Verify
              </th>
            </tr>
          </thead>
          <tbody>
            {bench.rows.map((row) => (
              <tr key={row.scheme} className="border-line border-b last:border-b-0">
                <th scope="row" className="px-4 py-3 align-top font-medium">
                  {schemeName(data, row.scheme)}
                </th>
                <Timing timing={row.keygen} />
                <Timing timing={row.sign} />
                <Timing timing={row.verify} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground max-w-[68ch] text-sm">
        Single-process wall-clock timings on the machine above. They show how the schemes compare
        here. They are not Solana validator performance and they say nothing about other hardware.
      </p>
    </div>
  );
}
