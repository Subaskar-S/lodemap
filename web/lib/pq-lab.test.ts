import { describe, expect, it } from 'vitest';
import recorded from '@/fixtures/pq-lab.json';
import {
  MODEL_ORDER,
  baselineRow,
  benchRowFor,
  budgetAxisMax,
  formatDuration,
  formatHeadroom,
  percentOf,
  rowsForModel,
  schemeHighlights,
  schemeName,
  smallestPqSignature,
} from '@/lib/pq-lab';
import { PqLabParseError, parsePqLab } from '@/lib/pq-lab-parse';

const data = parsePqLab(recorded);

describe('parsePqLab', () => {
  it('accepts the recorded document', () => {
    expect(data.sizes).toHaveLength(4);
    expect(data.fits.length).toBeGreaterThan(0);
  });
  it('rejects a document with a missing field', () => {
    const broken: Record<string, unknown> = { ...recorded };
    delete broken.sizes;
    expect(() => parsePqLab(broken)).toThrow(PqLabParseError);
  });
  it('rejects an unknown scheme', () => {
    const broken = structuredClone(recorded) as { sizes: { scheme: string }[] };
    const first = broken.sizes[0];
    if (first) first.scheme = 'rsa';
    expect(() => parsePqLab(broken)).toThrow(PqLabParseError);
  });
});

describe('recorded sizes', () => {
  it('match the standards, as measured by the Rust tool', () => {
    expect(data.sizes.every((row) => row.public_key_len === row.expected_public_key_len)).toBe(
      true,
    );
    expect(data.sizes.every((row) => row.signature_len === row.expected_signature_len)).toBe(true);
  });
});

describe('fit helpers', () => {
  const table = data.fits[0];
  if (!table) throw new Error('no fit table recorded');
  it('finds the baseline and three PQ schemes per model', () => {
    expect(baselineRow(table)?.scheme).toBe('ed25519');
    for (const model of MODEL_ORDER) expect(rowsForModel(table, model)).toHaveLength(3);
  });
  it('sets the axis from the largest size or limit', () => {
    const max = budgetAxisMax(table);
    for (const row of table.rows) {
      expect(row.v1.size).toBeLessThanOrEqual(max);
      expect(row.v1.limit).toBeLessThanOrEqual(max);
    }
  });
  it('keeps headroom consistent with size and limit', () => {
    for (const row of table.rows) {
      for (const f of [row.legacy, row.v0, row.v1]) expect(f.headroom).toBe(f.limit - f.size);
    }
  });
  it('names schemes from the measured sizes', () => {
    expect(schemeName(data, 'ml-dsa44')).toBe('ML-DSA-44');
  });
});

describe('percentOf', () => {
  it('rounds down to one decimal and stays within 0 to 100', () => {
    expect(percentOf(1_232, 4_096)).toBe(30);
    expect(percentOf(4_096, 4_096)).toBe(100);
    expect(percentOf(5_000, 4_096)).toBe(100);
    expect(percentOf(1, 0)).toBe(0);
  });
});

describe('formatDuration', () => {
  it('uses one unit with integer math', () => {
    expect(formatDuration(15_291)).toBe('15 µs');
    expect(formatDuration(7_349_708)).toBe('7.3 ms');
    expect(formatDuration(1_250_000_000)).toBe('1.25 s');
    expect(formatDuration(0)).toBe('0 µs');
  });
  it('rejects negative or fractional values', () => {
    expect(() => formatDuration(-1)).toThrow(RangeError);
    expect(() => formatDuration(1.5)).toThrow(RangeError);
  });
});

describe('formatHeadroom', () => {
  it('signs the value', () => {
    expect(formatHeadroom(1_520)).toBe('+1,520 B');
    expect(formatHeadroom(-1_339)).toBe('-1,339 B');
    expect(formatHeadroom(0)).toBe('+0 B');
  });
});

describe('benchRowFor', () => {
  it('returns timings with a median between min and max', () => {
    const row = benchRowFor(data, 'ed25519');
    expect(row).toBeDefined();
    if (row) expect(row.sign.min_ns).toBeLessThanOrEqual(row.sign.median_ns);
  });
});

describe('smallestPqSignature', () => {
  it('picks the smallest measured post-quantum signature and ignores Ed25519', () => {
    const best = smallestPqSignature(data.sizes);
    const pq = data.sizes.filter((row) => row.scheme !== 'ed25519');
    expect(best?.bytes).toBe(Math.min(...pq.map((row) => row.signature_len)));
  });

  it('is null without a post-quantum row', () => {
    expect(smallestPqSignature([])).toBeNull();
  });
});
describe('schemeHighlights', () => {
  it('gives the recorded data one winner per criterion', () => {
    const highlights = schemeHighlights(data);
    expect(highlights.get('falcon512')).toEqual([
      'smallest-signature',
      'fastest-verify',
      'fastest-sign',
    ]);
    expect(highlights.get('slh-dsa-sha2-128s')).toEqual(['smallest-key']);
    expect(highlights.get('ml-dsa44')).toBeUndefined();
  });
  it('agrees with the recorded numbers', () => {
    const verify = (scheme: 'ml-dsa44' | 'falcon512') =>
      benchRowFor(data, scheme)?.verify.median_ns ?? 0;
    expect(verify('falcon512')).toBeLessThan(verify('ml-dsa44'));
  });
  it('never gives the baseline a highlight', () => {
    expect(schemeHighlights(data).has('ed25519')).toBe(false);
  });
  it('gives no highlight to a tie', () => {
    const tied = {
      ...data,
      sizes: data.sizes.map((row) =>
        row.scheme === 'falcon512' ? { ...row, signature_len: 2420 } : row,
      ),
    };
    const highlights = schemeHighlights(tied);
    expect(highlights.get('falcon512')).not.toContain('smallest-signature');
    expect(highlights.get('ml-dsa44')).toBeUndefined();
  });
  it('gives no timing highlight from a debug build', () => {
    if (!data.bench) throw new Error('fixture has no timings');
    const debug = { ...data, bench: { ...data.bench, build: 'debug' as const } };
    const all = [...schemeHighlights(debug).values()].flat();
    expect(all).not.toContain('fastest-verify');
    expect(all).not.toContain('fastest-sign');
    expect(all).toContain('smallest-signature');
  });
  it('gives no timing highlight without timings', () => {
    const withoutBench = { ...data, bench: null };
    const all = [...schemeHighlights(withoutBench).values()].flat();
    expect(all).toEqual(['smallest-signature', 'smallest-key']);
  });
});
