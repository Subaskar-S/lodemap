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
