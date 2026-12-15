import { describe, expect, it } from 'vitest';
import usdcReport from '@/fixtures/token-mint-multisig.report.json';
import {
  BASE_MARKER_RADIUS,
  MAP_CENTRE,
  MAP_SIZE,
  RING_RADIUS,
  layoutNodes,
  markerPath,
  markerRadius,
  placeRingLabels,
  ringLabelDegrees,
  ringPoint,
  satellitePoints,
  summariseMap,
} from '@/lib/authority-map';
import { parseReport } from '@/lib/report';

const findings = parseReport(usdcReport).findings;

describe('markerRadius', () => {
  it('uses the base size and says so when no balance was read', () => {
    expect(markerRadius(null)).toEqual({ radius: BASE_MARKER_RADIUS, sizedByValue: false });
    expect(markerRadius(undefined).sizedByValue).toBe(false);
    expect(markerRadius('not a number').sizedByValue).toBe(false);
  });
  it('grows in steps with the balance and never shrinks', () => {
    const sol = (n: bigint) => (n * 1_000_000_000n).toString();
    const radii = [0n, 1n, 10n, 100n, 1_000n].map((n) => markerRadius(sol(n)).radius);
    expect(radii).toEqual([12, 15, 18, 21, 24]);
    expect(markerRadius('999999999').radius).toBe(12);
  });
  it('handles balances beyond 2^53 exactly', () => {
    expect(markerRadius('18446744073709551615').radius).toBe(24);
  });
});

describe('layoutNodes', () => {
  it('puts every finding on the ring of its level, inside the drawing area', () => {
    const nodes = layoutNodes(findings);
    expect(nodes).toHaveLength(findings.length);
    for (const node of nodes) {
      const distance = Math.hypot(node.x - MAP_CENTRE, node.y - MAP_CENTRE);
      expect(distance).toBeCloseTo(RING_RADIUS[node.level], 0);
      expect(node.x - node.radius).toBeGreaterThanOrEqual(0);
      expect(node.x + node.radius).toBeLessThanOrEqual(MAP_SIZE);
      expect(node.y - node.radius).toBeGreaterThanOrEqual(0);
      expect(node.y + node.radius).toBeLessThanOrEqual(MAP_SIZE);
    }
  });
  it('is deterministic', () => {
    expect(layoutNodes(findings)).toEqual(layoutNodes(findings));
  });
  it('spreads findings of one ring evenly without overlap', () => {
    const first = findings[0];
    if (!first) throw new Error('fixture has no findings');
    const many = ['A', 'B', 'C', 'D', 'E'].map((suffix) => ({
      ...first,
      id: `LODE-MINT-00${suffix}`,
    }));
    const nodes = layoutNodes(many);
    for (const [i, a] of nodes.entries()) {
      for (const b of nodes.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.radius + b.radius);
      }
    }
  });
  it('returns nothing for no findings', () => {
    expect(layoutNodes([])).toEqual([]);
  });
});

describe('markerPath', () => {
  it('gives a different shape for each level', () => {
    const shapes = new Set([
      markerPath('high', 13),
      markerPath('elevated', 13),
      markerPath('low', 13),
    ]);
    expect(shapes.size).toBe(3);
  });
});

describe('summariseMap', () => {
  it('names counts per ring', () => {
    const text = summariseMap(findings);
    expect(text).toContain(`${String(findings.length)} authorities`);
    expect(text).toContain('inner ring');
  });
  it('says so when the map is empty', () => {
    expect(summariseMap([])).toContain('No authority');
  });
  it('uses the singular for one authority', () => {
    expect(summariseMap(findings.slice(0, 1))).toContain('1 authority around');
  });
});

describe('satellitePoints', () => {
  it('places one dot per signer on a circle around the marker', () => {
    const points = satellitePoints({ radius: 15 }, 4);
    expect(points).toHaveLength(4);
    for (const point of points) expect(Math.hypot(point.x, point.y)).toBeCloseTo(27, 1);
  });
  it('starts at the top and keeps dots apart', () => {
    const points = satellitePoints({ radius: 15 }, 6);
    expect(points[0]).toEqual({ x: 0, y: -27 });
    for (const [i, a] of points.entries()) {
      for (const b of points.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(9);
    }
  });
  it('gives nothing for zero or invalid counts', () => {
    expect(satellitePoints({ radius: 15 }, 0)).toEqual([]);
    expect(satellitePoints({ radius: 15 }, -2)).toEqual([]);
    expect(satellitePoints({ radius: 15 }, 1.5)).toEqual([]);
  });
});

describe('ringLabelDegrees', () => {
  it('puts the label at the top of an empty ring', () => {
    expect(ringLabelDegrees([], 'high')).toBe(0);
  });
  it('uses the middle of the widest gap', () => {
    const nodes = [
      { level: 'high' as const, degrees: 0 },
      { level: 'high' as const, degrees: 90 },
    ];
    expect(ringLabelDegrees(nodes, 'high')).toBe(225);
  });
  it('ignores markers on other rings and handles one marker', () => {
    const nodes = [
      { level: 'elevated' as const, degrees: 40 },
      { level: 'high' as const, degrees: 100 },
    ];
    expect(ringLabelDegrees(nodes, 'high')).toBe(280);
    expect(ringLabelDegrees(nodes, 'low')).toBe(0);
  });
  it('never lands within a marker radius of any marker on its ring', () => {
    const nodes = layoutNodes(findings);
    for (const level of ['high', 'elevated', 'low'] as const) {
      const at = ringPoint(level, ringLabelDegrees(nodes, level));
      for (const node of nodes.filter((n) => n.level === level)) {
        expect(Math.hypot(at.x - node.x, at.y - node.y)).toBeGreaterThan(node.radius);
      }
    }
  });
});

describe('placeRingLabels', () => {
  it('keeps every ring label clear of markers, their text and other labels in all recorded reports', async () => {
    const { listExamples } = await import('@/lib/examples');
    for (const example of listExamples()) {
      const nodes = layoutNodes(example.report.findings);
      const width = example.report.findings.length <= 8 ? 120 : 56;
      const labels = placeRingLabels(nodes, width);
      const boxes = Object.values(labels).map((p) => ({
        left: p.x - 35,
        right: p.x + 35,
        top: p.y - 10,
        bottom: p.y + 10,
      }));
      for (const box of boxes) {
        for (const node of nodes) {
          const reach = node.radius + 8;
          const hitsMarker =
            box.left < node.x + reach &&
            box.right > node.x - reach &&
            box.top < node.y + reach &&
            box.bottom > node.y - reach;
          expect(hitsMarker, `${example.id} ${node.id}`).toBe(false);
        }
      }
    }
  });
});
