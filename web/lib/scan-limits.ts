/**
 * How long the web server waits for one scan. An upgradeable program reads its binary and samples
 * transactions, which took about 31 s on the public mainnet-beta endpoint on 14 Dec 2026, so the
 * limit leaves room for that. Shared with the pages so their text always matches the limit.
 */
export const SCAN_TIMEOUT_MS = 60_000;

/** The timeout in whole seconds, for text shown to visitors. */
export const SCAN_TIMEOUT_SECONDS = SCAN_TIMEOUT_MS / 1000;
