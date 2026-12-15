import type { RiskLevel } from '@/lib/risk';

/** One arc of the risk ring. Lengths are in the same unit as the circumference. */
export interface DonutSegment {
  readonly level: RiskLevel;
  readonly count: number;
  /** Visible length of the arc. */
  readonly length: number;
  /** Distance from the start of the ring (12 o'clock) to the start of this arc. */
  readonly start: number;
}

/** Display order of the ring, most severe first. */
export const DONUT_ORDER: readonly RiskLevel[] = ['high', 'elevated', 'low'];

/**
 * Turns finding counts into arcs of a ring with the given circumference. Levels with a zero count
 * get no arc. A gap separates arcs so neighbours stay distinct without relying on colour. When only
 * one level is present it fills the whole ring with no gap.
 */
export function donutSegments(
  counts: Readonly<Record<RiskLevel, number>>,
  circumference: number,
  gap: number,
): readonly DonutSegment[] {
  if (!(circumference > 0) || !(gap >= 0)) {
    throw new RangeError('circumference must be positive and gap must not be negative');
  }
  const present = DONUT_ORDER.filter((level) => counts[level] > 0);
  const total = present.reduce((sum, level) => sum + counts[level], 0);
  if (total === 0) return [];
  const gapLength = present.length > 1 ? gap : 0;
  const usable = circumference - gapLength * present.length;
  const segments: DonutSegment[] = [];
  let start = 0;
  for (const level of present) {
    const count = counts[level];
    const length = (usable * count) / total;
    segments.push({ level, count, length, start });
    start += length + gapLength;
  }
  return segments;
}
