# Roadmap

Source of truth for tasks: `.kiro/specs/lodemap/tasks.md`. This file records progress and changes of direction.

## Current phase: 0 (setup and verification), nearly complete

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

## Next
Phase 1: PQ core and domain model, then the transaction-fit analyzer.
