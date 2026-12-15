import Link from 'next/link';
import { formatBytes } from '@/lib/format';
import type { SizeRow } from '@/lib/generated/pq-lab';

/** Signature size as a multiple of the baseline, with one decimal, using integer math. */
export function multipleOf(value: number, baseline: number): string {
  if (!Number.isInteger(value) || !Number.isInteger(baseline) || baseline <= 0) {
    throw new RangeError('value and baseline must be integers and the baseline positive');
  }
  const tenths = Math.round((value * 10) / baseline);
  return `${String(Math.floor(tenths / 10))}.${String(tenths % 10)}x`;
}

/**
 * Measured signature sizes next to the legacy transaction limit.
 * Compares the signature alone with the limit. It makes no claim about a PQ wire format.
 */
export function SizeHighlights({
  rows,
  legacyLimit,
}: {
  readonly rows: readonly SizeRow[];
  readonly legacyLimit: number;
}) {
  const baseline = rows.find((row) => row.scheme === 'ed25519');
  if (!baseline) {
    return null;
  }
  const widest = Math.max(...rows.map((row) => row.signature_len), legacyLimit);
  return (
    <section aria-labelledby="sizes-title" className="border-line mt-16 border-t pt-10">
      <h2 id="sizes-title" className="text-xl font-semibold">
        What post-quantum signatures cost in bytes
      </h2>
      <p className="text-muted mt-2 max-w-[64ch] text-sm">
        Measured by generating real keys and signatures with the libraries Lodemap uses. A legacy
        Solana transaction is limited to {formatBytes(legacyLimit)}.
      </p>
      <div className="border-line bg-panel mt-6 overflow-x-auto rounded border">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">
            Measured signature size of each scheme, compared with Ed25519 and with the legacy
            transaction limit.
          </caption>
          <thead className="border-line text-muted border-b">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Scheme
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Signature
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Compared with Ed25519
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Alone, against the legacy limit (bar ends at the largest signature, the dark tick is
                the limit)
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.scheme} className="border-line border-b last:border-b-0">
                <th scope="row" className="px-4 py-3 font-medium">
                  {row.name}
                </th>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatBytes(row.signature_len)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {multipleOf(row.signature_len, baseline.signature_len)}
                </td>
                <td className="px-4 py-3">
                  <svg
                    viewBox="0 0 100 8"
                    preserveAspectRatio="none"
                    className="h-2 w-40"
                    aria-hidden="true"
                  >
                    <rect width="100" height="8" className="fill-line" />
                    <rect
                      width={String((row.signature_len * 100) / widest)}
                      height="8"
                      className={
                        row.signature_len > legacyLimit ? 'fill-risk-elevated' : 'fill-primary'
                      }
                    />
                    <rect
                      x={String((legacyLimit * 100) / widest)}
                      width="1"
                      height="8"
                      className="fill-current"
                    />
                  </svg>
                  <span className="mt-1 block">
                    {row.signature_len > legacyLimit
                      ? 'Larger than the limit'
                      : 'Smaller than the limit'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted mt-3 text-sm">
        Each bar is a signature on one scale. The dark tick marks the legacy limit.
      </p>
      <p className="mt-4 text-sm">
        Fit depends on how keys and signatures would be carried, which no public specification
        defines yet. The{' '}
        <Link href="/lab" className="text-primary font-medium underline underline-offset-4">
          PQ lab
        </Link>{' '}
        shows three labelled models.
      </p>
    </section>
  );
}
