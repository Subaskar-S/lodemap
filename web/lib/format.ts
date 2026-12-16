/**
 * Formats a whole number of bytes for display, for example `2,420 B`.
 * Values come from the API as integers. Formatting happens only at the edge.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isInteger(bytes) || bytes < 0) {
    throw new RangeError(`bytes must be a non-negative integer, received ${String(bytes)}`);
  }
  return `${bytes.toLocaleString('en-US')} B`;
}

/** Signature size as a multiple of the baseline, with one decimal, using integer math. */
export function multipleOf(value: number, baseline: number): string {
  if (!Number.isInteger(value) || !Number.isInteger(baseline) || baseline <= 0) {
    throw new RangeError('value and baseline must be integers and the baseline positive');
  }
  const tenths = Math.round((value * 10) / baseline);
  return `${String(Math.floor(tenths / 10))}.${String(tenths % 10)}x`;
}
