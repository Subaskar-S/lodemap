import { describe, expect, it } from 'vitest';
import { explorerAddressUrl, explorerTxUrl } from '@/lib/explorer';

const ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SIGNATURE =
  '2KEbSP9fJJnMHLLxPruTomhWkDnxtC5ThBE2KDcGW2nUGQC5aEF8uzXZQbdqH4kFdm1G41XKLSNWQuAdd8MwNLLe';

describe('explorerAddressUrl', () => {
  it('links mainnet-beta without a cluster query', () => {
    expect(explorerAddressUrl(ADDRESS, 'mainnet-beta')).toBe(
      `https://explorer.solana.com/address/${ADDRESS}`,
    );
  });
  it('adds the cluster for devnet', () => {
    expect(explorerAddressUrl(ADDRESS, 'devnet')).toBe(
      `https://explorer.solana.com/address/${ADDRESS}?cluster=devnet`,
    );
  });
  it('gives no link for a custom cluster', () => {
    expect(explorerAddressUrl(ADDRESS, 'custom')).toBeNull();
  });
  it('gives no link for text that is not an address', () => {
    expect(explorerAddressUrl('../../evil?x=1', 'mainnet-beta')).toBeNull();
    expect(explorerAddressUrl('', 'mainnet-beta')).toBeNull();
  });
});

describe('explorerTxUrl', () => {
  it('links a signature', () => {
    expect(explorerTxUrl(SIGNATURE, 'mainnet-beta')).toBe(
      `https://explorer.solana.com/tx/${SIGNATURE}`,
    );
  });
  it('rejects malformed signatures and custom clusters', () => {
    expect(explorerTxUrl('abc', 'mainnet-beta')).toBeNull();
    expect(explorerTxUrl(`${SIGNATURE}/../x`, 'mainnet-beta')).toBeNull();
    expect(explorerTxUrl(SIGNATURE, 'custom')).toBeNull();
  });
});
