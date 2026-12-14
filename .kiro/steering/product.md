# Product and honesty rules (always applied)

## What this project is

Lodemap: open-source post-quantum readiness scanner for Solana. It reads on-chain data, finds Ed25519 authorities that control value or code, scores them, and outputs a migration plan. It also contains a PQ signature size, transaction-fit and benchmark lab.

Source of truth for scope: `.kiro/specs/lodemap/` (requirements.md, design.md, tasks.md, frontend.md). If a request conflicts with the spec, ask before changing scope.

## Language rules

- Code, comments, commit messages, docs, UI copy, and public text: English. Plain words, short sentences, sentence case.
- Identifiers: `snake_case` in Rust, `camelCase` in TypeScript variables, `PascalCase` for types and components, `SCREAMING_SNAKE_CASE` for constants. Finding IDs: `LODE-<AREA>-<NNN>`.
- Chat explanations to the maintainer may be in Tamil. Nothing in the repository is Tamil unless the maintainer asks.
- Use one term per concept: "authority" (not "owner" or "signer" for the same thing), "finding", "scheme", "plan step", "evidence".

## Honesty rules (hard constraints)

1. Never invent data: no made-up benchmarks, prices, balances, or counts. If a value is unavailable, show "unavailable" and say why.
2. Label every finding as `observed` (seen on-chain) or `heuristic` (inferred).
3. Never claim compatibility with the official PQ Key Registry until its specification is public and verified. Describe it only as publicly documented, with source and date.
4. Never claim a quantum computer can currently break Ed25519.
5. Every number shown to a user must trace to evidence (RPC call, slot, or measured benchmark).
6. Anything that was not verified against a primary source is marked `[VERIFY]` in docs and must be resolved before release.
7. Never name or shame a third-party project in public results without a disclosure process.

## Security rules

- Never read, request, store, or log private keys, seed phrases, or keypair files.
- Read-only RPC only. No transaction signing or sending anywhere in the codebase.
- Secrets live in environment variables or the platform secret store, never in the repository.
