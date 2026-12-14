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
                Alone, against the legacy limit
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
                  {row.signature_len > legacyLimit
                    ? 'Larger than the limit'
                    : 'Smaller than the limit'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
