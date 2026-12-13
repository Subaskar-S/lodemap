# Roadmap

Source of truth for tasks: `.kiro/specs/lodemap/tasks.md`. This file records progress and changes of direction.

## Current phase: 1 complete (PQ core and domain model); Phase 2 next

Done:
- Specification and engineering standards.
- Workspace, toolchain pin, lint and format configuration, CI (all jobs green), git hooks.
- Verified sources and decisions (`docs/sources.md`, `docs/decisions/`).
- PQ library spike: sizes match the standards, two ML-DSA implementations agree.
- Solana SDK spike: on-curve check, layouts decoded from real accounts.
- Real mainnet fixtures recorded.
- Colour contrast verified for light and dark themes; three tokens changed.

Open:
- Contract pipeline Rust to OpenAPI to TypeScript (0.9), at the start of Phase 1 once domain types exist.
- Fixtures still missing: a stake account, a wallet with token holdings, a Squads multisig (Phase 3).

## Changes of direction
- PDA authorities are scored as indirect risk, not as safe (ADR 0003).
- The first multisig layout is the SPL Token multisig, verified on real accounts (ADR 0003).
- PQ transaction-fit results are reported under three modelling assumptions because no public PQ wire format exists (ADR 0004).

## Phase 1 (done)
- `lodemap-pq`: real keygen, sign, verify for Ed25519, ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft). Measured sizes asserted against the standards.
- Known-answer tests (NIST ACVP keygen, RFC 8032) and an `ml-dsa` against `libcrux-ml-dsa` cross-check.
- Criterion benches and `lodemap pq sizes` / `lodemap pq bench`.
- `lodemap-core::model`: domain types, integer-only scores, JSON Schema committed and drift-tested, TypeScript types generated.
- Still open from Phase 0: fixtures for a stake account, a token wallet and a Squads multisig (needed in Phase 3); OpenAPI in Phase 8.

## Next
Phase 2: transaction-fit analyzer.
