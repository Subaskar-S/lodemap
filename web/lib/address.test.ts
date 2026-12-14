import { describe, expect, it } from 'vitest';
import { checkAddress, decodeBase58, shortAddress } from '@/lib/address';

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

describe('checkAddress', () => {
  it('accepts a real address', () => {
    expect(checkAddress(USDC)).toEqual({ ok: true, address: USDC });
    expect(checkAddress(`  ${USDC}\n`)).toEqual({ ok: true, address: USDC });
  });
  it('accepts the all-zero system program address', () => {
    expect(checkAddress('11111111111111111111111111111111').ok).toBe(true);
  });
  it('rejects empty input', () => {
    expect(checkAddress('')).toMatchObject({ ok: false });
  });
  it('names the first character outside the base58 alphabet', () => {
    const result = checkAddress(`0${USDC.slice(1)}`);
    expect(result).toMatchObject({ ok: false });
    expect(result.ok ? '' : result.reason).toContain('"0"');
  });
  it('rejects values that do not decode to 32 bytes', () => {
    expect(checkAddress('abc')).toMatchObject({ ok: false });
    expect(checkAddress(`${USDC}${USDC}`)).toMatchObject({ ok: false });
  });
});

describe('decodeBase58', () => {
  it('keeps leading zero bytes for leading 1 characters', () => {
    expect(Array.from(decodeBase58('112') ?? [])).toEqual([0, 0, 1]);
  });
  it('returns null for characters outside the alphabet', () => {
    expect(decodeBase58('0OIl')).toBeNull();
  });
});

describe('shortAddress', () => {
  it('keeps both ends', () => {
    expect(shortAddress(USDC)).toBe('EPjF…Dt1v');
    expect(shortAddress('abc')).toBe('abc');
  });
});
