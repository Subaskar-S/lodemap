# Lodemap

Open, verifiable post-quantum key inventory for Solana.

> Status: phases 0 to 6 are done, phase 7 is partly done, and phase 8 is in progress. The website at <https://lodemap-nine.vercel.app> shows recorded reports, the authority map and the PQ lab, and runs live scans of mainnet-beta and devnet addresses through a small API (`crates/lodemap-api`, ADR 0010). A CycloneDX CBOM export exists in the CLI (`--format cbom`). Nothing here is a security product.

## What it will do

Give Lodemap a Solana address. It reads on-chain data and reports which Ed25519 keys control value or code, how they are protected, and which to migrate first. Every finding comes with its evidence (RPC method, slot, account). Results export as JSON, Markdown, HTML, SARIF and a CycloneDX 1.6 CBOM.

It also includes a lab that measures real post-quantum signature sizes (ML-DSA-44, SLH-DSA-128s, Falcon-512) and checks them against Solana's transaction limits (1,232 bytes legacy, 4,096 bytes v1), under clearly labelled modelling assumptions.

## What it is not

- Not a wallet, vault or custody product.
- Not an implementation of any Solana PQ Key Registry. That specification is not final, and Lodemap makes no compatibility claim.
- Not a statement that today's quantum computers can break Ed25519.
- Not a source of financial advice.

## Why a new tool

Solana's Phase 1 post-quantum protection is opt-in ([Anza](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era)). Teams need to know which keys matter first. A Solana address is already a public key, so "is this key exposed?" is the wrong question. Lodemap asks what a key controls and how it is protected.

## Repository layout

```text
crates/    Rust workspace (core, pq, report, cli, api)
fixtures/  Recorded mainnet RPC responses used by tests
docs/      Sources, decisions, methodology
web/       Next.js frontend
.kiro/     Specs (requirements, design, tasks) and engineering standards
```

## Development

Requires the pinned Rust toolchain (installed automatically by `rustup` from `rust-toolchain.toml`) and `cargo-nextest`, `cargo-deny`, `cargo-audit`, `taplo`, `typos`.

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo nextest run --workspace
cargo deny check
```

## Try it

```sh
cargo run -p lodemap-cli -- pq sizes
cargo run --release -p lodemap-cli -- pq bench --iterations 20
cargo run -p lodemap-cli -- pq fit --example sol-transfer
cargo run -p lodemap-cli -- scan JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4
```

`scan` reads one address on mainnet-beta and prints a report with scored authorities, evidence and a migration plan (`docs/cli.md`, `docs/methodology.md`). `pq sizes` generates real keys and signatures and prints the measured sizes. `pq bench` prints wall-clock medians with the machine and library versions. `fixtures record` scans a live address and saves the RPC responses as test fixtures (`docs/scanners.md`). `pq fit` shows whether each scheme fits a transaction template in the legacy, v0 and v1 formats, under three labelled modelling assumptions (`docs/pq-fit.md`).

## Documentation

- CLI and report formats: `docs/cli.md`
- Architecture, threat model, limitations: `docs/architecture.md`, `docs/threat-model.md`, `docs/limitations.md`
- GitHub Action: `docs/github-action.md`
- Demo and write-up: `docs/demo.md`, `docs/writeup.md`
- Signature-dependency checks: `docs/signature-dependencies.md`
- Scoring method: `docs/methodology.md`
- Report schema: `docs/schema/report.schema.json` (generated from Rust, checked in CI)
- Plan: `.kiro/specs/lodemap/` (requirements, design, tasks, frontend)
- Verified sources: `docs/sources.md`
- Decisions: `docs/decisions/`

## Honesty

Unverified claims are marked `[VERIFY]` in the docs. `ml-dsa` (RustCrypto) states it has not been independently audited. Falcon (FN-DSA) is a draft standard.

## Licence

Apache-2.0. See `LICENSE` and `NOTICE`.
