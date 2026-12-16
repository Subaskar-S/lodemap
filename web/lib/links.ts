/** Address of the hosted website. Used for absolute link-preview URLs. */
export const SITE_URL = 'https://lodemap-pq.vercel.app';
/** Public repository. */
export const REPO_URL = 'https://github.com/Subaskar-S/lodemap';

/** Primary sources cited on the site. Each one is recorded in `docs/sources.md`. */
export const SOURCES = [
  {
    name: 'Anza, "Solana\'s post-quantum path in the AI era", 3 December 2026',
    url: 'https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era',
    supports:
      'The PQ Key Registry description and the opt-in first phase with a 31 March 2027 target.',
  },
  {
    name: 'SIMD-0385, transaction v1',
    url: 'https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md',
    supports: 'The 4,096-byte limit of version 1 transactions and its constraints.',
  },
  {
    name: 'SIMD-0296, larger transactions',
    url: 'https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0296-larger-transactions.md',
    supports: 'Background for the larger transaction size.',
  },
  {
    name: 'Solana documentation, transaction structure',
    url: 'https://solana.com/docs/core/transactions/transaction-structure',
    supports: 'The legacy and version 0 limit of 1,232 bytes.',
  },
] as const;

/** Link to a file or folder of the repository on its main branch. */
export function repoPath(path: string): string {
  return `${REPO_URL}/blob/main/${path}`;
}
