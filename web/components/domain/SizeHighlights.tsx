'use client';
import Link from 'next/link';
import { useId, useState } from 'react';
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

type LimitChoice = 'legacy' | 'v1';

const LIMIT_NAMES: Readonly<Record<LimitChoice, string>> = {
  legacy: 'Legacy',
  v1: 'Transaction v1',
};

/**
 * Measured signature sizes next to a transaction size limit, with a switch between the legacy
 * limit and the version 1 limit. It compares the signature alone with the limit. It makes no claim
 * about a PQ wire format, and a whole transaction carries more than one signature.
 */
export function SizeHighlights({
  rows,
  legacyLimit,
  v1Limit,
}: {
  readonly rows: readonly SizeRow[];
  readonly legacyLimit: number;
  /** Version 1 limit in bytes. Without it the switch is not shown. */
  readonly v1Limit?: number | undefined;
}) {
  const groupId = useId();
  const [choice, setChoice] = useState<LimitChoice>('legacy');
  const baseline = rows.find((row) => row.scheme === 'ed25519');
  if (!baseline) {
    return null;
  }
  const limit = choice === 'v1' && v1Limit !== undefined ? v1Limit : legacyLimit;
  const limitName = choice === 'v1' && v1Limit !== undefined ? LIMIT_NAMES.v1 : LIMIT_NAMES.legacy;
  // One scale for both limits, so only the tick moves when the switch changes.
  const widest = Math.max(...rows.map((row) => row.signature_len), legacyLimit, v1Limit ?? 0);
  const pq = rows.filter((row) => row.scheme !== 'ed25519');
  const pqUnder = pq.filter((row) => row.signature_len <= limit).length;
  return (
    <section aria-labelledby="sizes-title" className="flex flex-col gap-3">
      <h2 id="sizes-title" className="text-lg font-semibold">
        What post-quantum signatures cost in bytes
      </h2>
      <p className="text-muted-foreground max-w-[64ch] text-sm">
        Measured by generating real keys and signatures with the libraries Lodemap uses. A legacy
        Solana transaction is limited to {formatBytes(legacyLimit)}
        {v1Limit === undefined ? '' : `, and a version 1 transaction to ${formatBytes(v1Limit)}`}.
      </p>
      {v1Limit === undefined ? null : (
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="sr-only">Limit to compare with</legend>
          <span aria-hidden="true" className="text-muted-foreground text-sm">
            Compare with
          </span>
          <div className="border-input bg-background inline-flex gap-0.5 rounded-md border p-0.5">
            {(['legacy', 'v1'] as const).map((option) => (
              <label key={option} className="relative">
                <input
                  type="radio"
                  name={`${groupId}-limit`}
                  value={option}
                  checked={choice === option}
                  onChange={() => {
                    setChoice(option);
                  }}
                  className="peer sr-only"
                />
                <span className="text-muted-foreground peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-primary hover:text-foreground inline-flex min-h-11 cursor-pointer items-center rounded-sm px-3 text-sm font-medium transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 sm:min-h-8">
                  {LIMIT_NAMES[option]} limit,{' '}
                  <span className="ml-1 font-mono tabular-nums">
                    {formatBytes(option === 'v1' ? v1Limit : legacyLimit)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p role="status" className="text-sm">
        Signature alone: {pqUnder} of {pq.length} post-quantum signatures are under the{' '}
        {limitName.toLowerCase()} limit of {formatBytes(limit)}.
      </p>
      <div className="border-border overflow-x-auto rounded-md border">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">
            Measured signature size of each scheme, compared with Ed25519 and with the legacy
            transaction limit.
          </caption>
          <thead className="border-border text-muted-foreground border-b">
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
                Alone, against the {limitName.toLowerCase()} limit
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.scheme} className="border-border border-b last:border-b-0">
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
                        row.signature_len > limit
                          ? 'fill-risk-elevated transition-colors duration-300'
                          : 'fill-primary transition-colors duration-300'
                      }
                    />
                    <rect
                      x={String((limit * 100) / widest)}
                      width="1"
                      height="8"
                      className="fill-foreground"
                    />
                  </svg>
                  <span className="mt-1 block">
                    {row.signature_len > limit ? 'Larger than the limit' : 'Smaller than the limit'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground text-sm">
        Each bar is a signature on one scale. The tick marks the {limitName.toLowerCase()} limit.
      </p>
      <p className="text-sm">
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
