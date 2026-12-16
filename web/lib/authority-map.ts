import { riskLevel } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';
import type { RiskLevel } from '@/lib/risk';

/** Side of the square drawing area, in SVG units. */
export const MAP_SIZE = 560;
/** Centre of the drawing area. */
export const MAP_CENTRE = MAP_SIZE / 2;
/** Radius of the circle that stands for the scanned target. */
export const TARGET_RADIUS = 42;

/** Rings from the centre outwards. Higher risk sits closer to the target. */
export const RING_RADIUS: Readonly<Record<RiskLevel, number>> = {
  high: 104,
  elevated: 160,
  low: 216,
  none: 216,
};

/** Order of the labelled rings, inner to outer. `none` shares the outer ring with `low`. */
export const RING_LEVELS: readonly Exclude<RiskLevel, 'none'>[] = ['high', 'elevated', 'low'];

/** Where the first marker of each ring sits, in degrees clockwise from the top. Staggered so the markers of different rings do not line up. */
const RING_START_DEGREES: Readonly<Record<RiskLevel, number>> = {
  high: 40,
  elevated: 85,
  low: 130,
  none: 130,
};

/** Marker radius when no value was read for the authority. */
export const BASE_MARKER_RADIUS = 15;

export interface MapNode {
  readonly id: string;
  readonly level: RiskLevel;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** Position on its ring, in degrees clockwise from the top. */
  readonly degrees: number;
  /** `true` when the radius follows a measured balance, `false` when the base size is used. */
  readonly sizedByValue: boolean;
}

/**
 * Marker radius from a lamport balance, in five steps: under 1, 1, 10, 100 and 1,000 SOL or more.
 * Steps instead of a continuous scale, so a reader can tell the sizes apart and compare them.
 */
export function markerRadius(lamports: string | null | undefined): {
  radius: number;
  sizedByValue: boolean;
} {
  if (lamports === null || lamports === undefined || !/^\d+$/.test(lamports)) {
    return { radius: BASE_MARKER_RADIUS, sizedByValue: false };
  }
  const value = BigInt(lamports);
  const SOL = 1_000_000_000n;
  const steps: readonly (readonly [bigint, number])[] = [
    [1_000n * SOL, 24],
    [100n * SOL, 21],
    [10n * SOL, 18],
    [SOL, 15],
  ];
  const hit = steps.find(([floor]) => value >= floor);
  return { radius: hit ? hit[1] : 12, sizedByValue: true };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Places each finding on the ring of its risk level. Findings on one ring are spread evenly, in the
 * order given, so the same report always gives the same picture. No randomness, no clock.
 */
export function layoutNodes(findings: readonly Finding[]): MapNode[] {
  const byLevel = new Map<RiskLevel, Finding[]>();
  for (const finding of findings) {
    const level = riskLevel(finding.score);
    byLevel.set(level, [...(byLevel.get(level) ?? []), finding]);
  }
  const nodes: MapNode[] = [];
  for (const finding of findings) {
    const level = riskLevel(finding.score);
    const ring = byLevel.get(level) ?? [];
    const index = ring.indexOf(finding);
    const degrees = RING_START_DEGREES[level] + (360 / ring.length) * index;
    const radians = ((degrees - 90) * Math.PI) / 180;
    const { radius, sizedByValue } = markerRadius(finding.value?.lamports);
    nodes.push({
      id: finding.id,
      level,
      x: round2(MAP_CENTRE + RING_RADIUS[level] * Math.cos(radians)),
      y: round2(MAP_CENTRE + RING_RADIUS[level] * Math.sin(radians)),
      radius,
      degrees: round2(degrees % 360),
      sizedByValue,
    });
  }
  return nodes;
}

/** SVG path for a marker: triangle (high), diamond (elevated), square (low and none). */
export function markerPath(level: RiskLevel, radius: number): string {
  const r = radius;
  if (level === 'high') {
    const x = round2(r * 0.95);
    const y = round2(r * 0.8);
    return `M0 ${String(-r)}L${String(x)} ${String(y)}L${String(-x)} ${String(y)}Z`;
  }
  if (level === 'elevated') {
    return `M0 ${String(-r)}L${String(r)} 0L0 ${String(r)}L${String(-r)} 0Z`;
  }
  const h = round2(r * 0.8);
  return `M${String(-h)} ${String(-h)}L${String(h)} ${String(-h)}L${String(h)} ${String(h)}L${String(-h)} ${String(h)}Z`;
}

/** One sentence for people who cannot see the drawing. Counts are per ring. */
export function summariseMap(findings: readonly Finding[]): string {
  if (findings.length === 0)
    return 'No authority was found, so the map shows only the scanned address.';
  const counts: Record<RiskLevel, number> = { none: 0, low: 0, elevated: 0, high: 0 };
  for (const finding of findings) counts[riskLevel(finding.score)] += 1;
  const parts = RING_LEVELS.filter(
    (level) => counts[level] + (level === 'low' ? counts.none : 0) > 0,
  ).map((level) => {
    const n = counts[level] + (level === 'low' ? counts.none : 0);
    return `${String(n)} ${level} on the ${level === 'high' ? 'inner' : level === 'elevated' ? 'middle' : 'outer'} ring`;
  });
  const noun = findings.length === 1 ? 'authority' : 'authorities';
  return `${String(findings.length)} ${noun} around the scanned address: ${parts.join(', ')}.`;
}

/** Radius of a signer dot drawn around a multisig marker. */
export const SATELLITE_RADIUS = 4.5;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Positions for the signer dots of a multisig, evenly around its marker and starting at the top.
 * One dot is one signer key. The dots are decoration for the picture and carry no other data.
 */
export function satellitePoints(node: Pick<MapNode, 'radius'>, count: number): Point[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const orbit = node.radius + 12;
  return Array.from({ length: count }, (_, index) => {
    const radians = ((360 / count) * index * Math.PI) / 180 - Math.PI / 2;
    return { x: round2(orbit * Math.cos(radians)), y: round2(orbit * Math.sin(radians)) };
  });
}

/**
 * Angle in degrees clockwise from the top for a ring label: the middle of the widest empty gap
 * between markers on that ring, so the label never sits on a marker. An empty ring gets the top.
 */
export function ringLabelDegrees(
  nodes: readonly Pick<MapNode, 'level' | 'degrees'>[],
  level: RiskLevel,
): number {
  const angles = nodes
    .filter((node) =>
      level === 'low' ? node.level === 'low' || node.level === 'none' : node.level === level,
    )
    .map((node) => ((node.degrees % 360) + 360) % 360)
    .sort((a, b) => a - b);
  const first = angles[0];
  if (first === undefined) return 0;
  let bestStart = first;
  let bestGap = -1;
  for (const [index, angle] of angles.entries()) {
    const next = angles[index + 1] ?? first + 360;
    if (next - angle > bestGap) {
      bestGap = next - angle;
      bestStart = angle;
    }
  }
  return round2((bestStart + bestGap / 2) % 360);
}

/** Point on a ring at the given angle, in degrees clockwise from the top. */
export function ringPoint(level: RiskLevel, degrees: number): Point {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return {
    x: round2(MAP_CENTRE + RING_RADIUS[level] * Math.cos(radians)),
    y: round2(MAP_CENTRE + RING_RADIUS[level] * Math.sin(radians)),
  };
}

/** Size of the text box of a ring label, in SVG units. "ELEVATED" at 11 units with letter spacing is about 70 wide. */
export const RING_LABEL_BOX = { width: 70, height: 20 } as const;

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function boxAround(x: number, y: number, width: number, height: number): Box {
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}

function overlapArea(a: Box, b: Box): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

/** Boxes a marker occupies: the marker with a margin, and the text under it. */
function nodeBoxes(node: MapNode, textWidth: number): Box[] {
  const reach = node.radius + 8;
  return [
    boxAround(node.x, node.y, reach * 2, reach * 2),
    {
      left: node.x - textWidth / 2,
      right: node.x + textWidth / 2,
      top: node.y + node.radius + 6,
      bottom: node.y + node.radius + 28,
    },
  ];
}

/**
 * Places the three ring labels so that none overlaps a marker, the text under a marker, or another
 * ring label. Candidates sit every 5 degrees; among those without overlap the one closest to the
 * middle of the widest gap on the ring wins. When nothing is free the least overlap wins.
 * `textWidth` is the width reserved under each marker for its label.
 */
export function placeRingLabels(
  nodes: readonly MapNode[],
  textWidth: number,
): Readonly<Record<'high' | 'elevated' | 'low', Point>> {
  const occupied = nodes.flatMap((node) => nodeBoxes(node, textWidth));
  const placed: Record<'high' | 'elevated' | 'low', Point> = {
    high: { x: 0, y: 0 },
    elevated: { x: 0, y: 0 },
    low: { x: 0, y: 0 },
  };
  for (const level of RING_LEVELS) {
    const preferred = ringLabelDegrees(nodes, level);
    let best = { degrees: preferred, overlap: Number.POSITIVE_INFINITY, distance: 0 };
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const point = ringPoint(level, degrees);
      const box = boxAround(point.x, point.y, RING_LABEL_BOX.width, RING_LABEL_BOX.height);
      const overlap = occupied.reduce((sum, other) => sum + overlapArea(box, other), 0);
      const apart = Math.abs(((degrees - preferred + 540) % 360) - 180);
      if (overlap < best.overlap || (overlap === best.overlap && apart < best.distance)) {
        best = { degrees, overlap, distance: apart };
      }
    }
    const point = ringPoint(level, best.degrees);
    placed[level] = point;
    occupied.push(boxAround(point.x, point.y, RING_LABEL_BOX.width, RING_LABEL_BOX.height));
  }
  return placed;
}
