import type { BenchRow, FitRow, FitTable, LabData, SizeRow } from '@/lib/generated/pq-lab';

type Scheme = FitRow['scheme'];
type Model = NonNullable<FitRow['model']>;

/** Letter and wording of each modelling assumption. Same text as `FitModel` in `lodemap-pq`. */
export const MODEL_INFO: Readonly<Record<Model, { letter: string; description: string }>> = {
  'signature-only': { letter: 'A', description: 'PQ signature replaces the 64-byte signature' },
  'signature-and-key-replace-address': {
    letter: 'B',
    description: 'PQ signature and PQ key replace the signature and the signer address',
  },
  'signature-and-key-in-addition': {
    letter: 'C',
    description: 'PQ signature replaces the signature; PQ key is carried in addition',
  },
};

/** Models in display order. */
export const MODEL_ORDER: readonly Model[] = [
  'signature-only',
  'signature-and-key-replace-address',
  'signature-and-key-in-addition',
];

/** Display name of a scheme, taken from the measured sizes. Falls back to the id. */
export function schemeName(data: LabData, scheme: Scheme): string {
  return data.sizes.find((row) => row.scheme === scheme)?.name ?? scheme;
}

/** Rows of a fit table for one model, in scheme order. The baseline has no model. */
export function rowsForModel(table: FitTable, model: Model): FitRow[] {
  return table.rows.filter((row) => row.model === model);
}

/** The Ed25519 baseline row of a fit table. It is the real format, not a model. */
export function baselineRow(table: FitTable): FitRow | undefined {
  return table.rows.find((row) => row.model === null || row.model === undefined);
}

/** Largest size in a table, or the larger limit when every size is smaller. Sets the bar scale. */
export function budgetAxisMax(table: FitTable): number {
  let max = 0;
  for (const row of table.rows) {
    max = Math.max(max, row.legacy.size, row.v0.size, row.v1.size, row.legacy.limit, row.v1.limit);
  }
  return max;
}

/** Position of a value on a 0 to 100 scale. Integer math, rounded down to 0.1. */
export function percentOf(value: number, axisMax: number): number {
  if (axisMax <= 0) return 0;
  return Math.min(100, Math.floor((value * 1000) / axisMax) / 10);
}

/** Formats nanoseconds with one unit and integer math: `15 µs`, `7.3 ms`, `1.25 s`. */
export function formatDuration(ns: number): string {
  if (!Number.isInteger(ns) || ns < 0) {
    throw new RangeError(`duration must be a non-negative integer, received ${String(ns)}`);
  }
  if (ns < 1_000_000) return `${String(Math.trunc(ns / 1_000))} µs`;
  if (ns < 1_000_000_000) {
    return `${String(Math.trunc(ns / 1_000_000))}.${String(Math.trunc((ns % 1_000_000) / 100_000))} ms`;
  }
  const hundredths = Math.trunc((ns % 1_000_000_000) / 10_000_000);
  return `${String(Math.trunc(ns / 1_000_000_000))}.${String(hundredths).padStart(2, '0')} s`;
}

/** Timing row for a scheme, or `undefined` when the document has no timings. */
export function benchRowFor(data: LabData, scheme: Scheme): BenchRow | undefined {
  return data.bench?.rows.find((row) => row.scheme === scheme);
}

/** Formats headroom with a sign: `+1,520 B` when there is room, `-1,339 B` when over the limit. */
export function formatHeadroom(headroom: number): string {
  if (!Number.isInteger(headroom)) {
    throw new RangeError(`headroom must be an integer, received ${String(headroom)}`);
  }
  const abs = Math.abs(headroom).toLocaleString('en-US');
  return `${headroom < 0 ? '-' : '+'}${abs} B`;
}

/** The post-quantum scheme with the smallest measured signature. Ed25519 is not a candidate. */
export function smallestPqSignature(
  rows: readonly SizeRow[],
): { readonly name: string; readonly bytes: number } | null {
  let best: { name: string; bytes: number } | null = null;
  for (const row of rows) {
    if (row.scheme === 'ed25519') continue;
    if (best === null || row.signature_len < best.bytes) {
      best = { name: row.name, bytes: row.signature_len };
    }
  }
  return best;
}

/** What a scheme is best at among the post-quantum schemes in the recorded data. */
export type Highlight = 'smallest-signature' | 'smallest-key' | 'fastest-verify' | 'fastest-sign';

/** Badge text of each highlight. */
export const HIGHLIGHT_LABELS: Readonly<Record<Highlight, string>> = {
  'smallest-signature': 'Smallest signature',
  'smallest-key': 'Smallest public key',
  'fastest-verify': 'Fastest to verify',
  'fastest-sign': 'Fastest to sign',
};

/** The scheme with the one lowest value, or `undefined` when nothing is measured or two tie. */
function uniqueLowest(
  entries: readonly { readonly scheme: Scheme; readonly value: number }[],
): Scheme | undefined {
  if (entries.length === 0) return undefined;
  const lowest = Math.min(...entries.map((entry) => entry.value));
  const winners = entries.filter((entry) => entry.value === lowest);
  return winners.length === 1 ? winners[0]?.scheme : undefined;
}

/**
 * Highlights per scheme, computed from the recorded data and never written by hand. Ed25519 is the
 * baseline and does not compete. A highlight needs one clear winner, so a tie gives none. Timing
 * highlights need a timing for every post-quantum scheme and a release build.
 */
export function schemeHighlights(data: LabData): Map<Scheme, Highlight[]> {
  const result = new Map<Scheme, Highlight[]>();
  const add = (scheme: Scheme | undefined, highlight: Highlight) => {
    if (scheme === undefined) return;
    result.set(scheme, [...(result.get(scheme) ?? []), highlight]);
  };
  const pq = data.sizes.filter((row) => row.scheme !== 'ed25519');
  add(
    uniqueLowest(pq.map((row) => ({ scheme: row.scheme, value: row.signature_len }))),
    'smallest-signature',
  );
  add(
    uniqueLowest(pq.map((row) => ({ scheme: row.scheme, value: row.public_key_len }))),
    'smallest-key',
  );
  const timings = pq.map((row) => ({ scheme: row.scheme, bench: benchRowFor(data, row.scheme) }));
  const complete = timings.every((timing) => timing.bench !== undefined);
  if (data.bench && data.bench.build !== 'debug' && complete && timings.length > 0) {
    add(
      uniqueLowest(
        timings.map((t) => ({ scheme: t.scheme, value: t.bench?.verify.median_ns ?? Infinity })),
      ),
      'fastest-verify',
    );
    add(
      uniqueLowest(
        timings.map((t) => ({ scheme: t.scheme, value: t.bench?.sign.median_ns ?? Infinity })),
      ),
      'fastest-sign',
    );
  }
  return result;
}
