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
