import { checkAddress } from '@/lib/address';
import type { Report } from '@/lib/generated/report';

const BASE = 'https://explorer.solana.com';

function clusterQuery(cluster: Report['target']['cluster']): string | null {
  switch (cluster) {
    case 'mainnet-beta':
      return '';
    case 'devnet':
      return '?cluster=devnet';
    case 'custom':
      // A custom RPC has no public explorer view. Returning null means: show no link.
      return null;
  }
}

/**
 * Link to an address on the Solana Explorer, or `null` when no honest link exists (custom cluster
 * or an invalid address). The address is validated first, so nothing unchecked reaches a URL.
 */
export function explorerAddressUrl(
  address: string,
  cluster: Report['target']['cluster'],
): string | null {
  const query = clusterQuery(cluster);
  const checked = checkAddress(address);
  if (query === null || !checked.ok) return null;
  return `${BASE}/address/${checked.address}${query}`;
}

const SIGNATURE_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

/** Link to a transaction on the Solana Explorer, or `null` for a custom cluster or a malformed signature. */
export function explorerTxUrl(
  signature: string,
  cluster: Report['target']['cluster'],
): string | null {
  const query = clusterQuery(cluster);
  if (query === null || !SIGNATURE_PATTERN.test(signature)) return null;
  return `${BASE}/tx/${signature}${query}`;
}
