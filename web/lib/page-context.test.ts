import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCommandData } from '@/lib/page-context';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('loadCommandData', () => {
  it('offers the sample accounts as live scans when an API is configured', () => {
    vi.stubEnv('LODEMAP_API_URL', 'https://api.example.test');
    const data = loadCommandData();
    expect(data.liveEnabled).toBe(true);
    expect(data.liveExamples).toHaveLength(data.samples.length);
    for (const example of data.liveExamples) {
      expect(example.href).toMatch(
        /^\/scan\/live\?address=[1-9A-HJ-NP-Za-km-z]{32,44}&cluster=mainnet-beta$/,
      );
    }
  });

  it('offers no live scans when no API is configured', () => {
    vi.stubEnv('LODEMAP_API_URL', '');
    const data = loadCommandData();
    expect(data.liveEnabled).toBe(false);
    expect(data.liveExamples).toEqual([]);
    expect(data.samples.length).toBeGreaterThan(0);
  });
});
