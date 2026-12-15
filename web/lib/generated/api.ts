/* eslint-disable */
// Generated from docs/schema/openapi.json. Do not edit.
// Regenerate with `pnpm gen:types`.

/**
 * The accepted request body. Unknown fields are refused.
 */
export interface ScanRequest {
/**
 * Solana address to scan, in base58.
 */
address: string
/**
 * Cluster to read. The server chooses the RPC endpoint from this name.
 */
cluster: ("mainnet-beta" | "devnet")
/**
 * Output format. Defaults to `json`.
 */
format?: ("json" | "markdown" | "html" | "sarif" | "cbom")
}
