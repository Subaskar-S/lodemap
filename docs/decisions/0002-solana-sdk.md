# 0002. Solana crates and RPC approach

Date: 2026-12-12. Status: accepted.

## Context

Lodemap reads accounts over JSON-RPC, decodes a few well-known layouts, checks whether an address is on the Ed25519 curve, and computes transaction sizes. It runs in a CLI and in a serverless function.

## Candidates

- `solana-sdk` 5.0.0 and `solana-rpc-client` 4.5.0 (MSRV 1.99.1, large dependency tree, async client tied to the Solana toolchain).
- Small focused crates: `solana-pubkey` 4.4.0 (needs the `curve25519` feature for `is_on_curve`), `solana-sdk-ids` 3.1.0, `solana-ed25519-program` 3.0.0.
- A thin JSON-RPC client written on `reqwest` (0.13.x) behind a `RpcClient` trait.

## Spike result

- `solana-pubkey` with `curve25519` resolved only after refreshing the crates.io index (stale local index selected old `solana-ed25519`). Run `cargo generate-lockfile` if resolution fails.
- `is_on_curve` works. Jupiter's upgrade authority is off-curve; USDC multisig signers are on-curve.
- Layouts decoded by hand from fixtures matched the real accounts: loader-v3 `ProgramData` header, SPL Token mint (82 bytes), SPL Token multisig (355 bytes).

## Decision

- Own thin `RpcClient` trait with an HTTP implementation (`reqwest`) and a fixture implementation. No `solana-rpc-client`.
- Use `solana-pubkey` (with `curve25519`), `solana-sdk-ids`, and `solana-ed25519-program` for constants and the curve check.
- Decode account layouts with small, tested functions and fuzz them. Use raw base64 responses, not the RPC's `jsonParsed` output, so behaviour does not depend on server-side parsers. Keep `jsonParsed` fixtures only for cross-checking tests.
- Transaction v1 size is computed by Lodemap from the SIMD-0385 wire format (no published SDK type was relied on). Legacy and v0 sizes use `solana-message` and are cross-checked.

## Consequences

- Fewer dependencies, faster builds, easier serverless packaging.
- We own the decoders, so they need property tests and fuzzing (Phase 3).
