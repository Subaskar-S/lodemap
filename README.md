# Lodemap

**Know which Solana keys matter most for post-quantum readiness.**

Lodemap is an open-source scanner. Give it a Solana address and it reads the chain, finds the Ed25519 keys that control value or code, scores how each one is protected, and writes a migration plan. Every finding carries its evidence. It also measures real post-quantum signature sizes and checks whether they fit in a Solana transaction.

[![CI](https://github.com/Subaskar-S/lodemap/actions/workflows/ci.yml/badge.svg)](https://github.com/Subaskar-S/lodemap/actions/workflows/ci.yml)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)

Built for the Quantum Solana hackathon, Readiness category.

**[Live demo](https://lodemap-pq.vercel.app)** · [Write-up](docs/writeup.md) · [How scores work](docs/methodology.md) · [Architecture](docs/architecture.md) · [Limitations](docs/limitations.md) · [Changelog](CHANGELOG.md)

![A Lodemap report for a Token-2022 mint: key figures, an authority map, and the selected authority with its score worked out](docs/images/report.png)

> Nothing here is a security product. A score ranks authorities for review. It does not predict an attack, and no quantum computer is known to break Ed25519 today.

## Evaluate it in three minutes

1. Open the [live demo](https://lodemap-pq.vercel.app) and choose **Token-2022 mint**. The report opens with a "Review first" line. Select any authority to see its score worked out and its evidence.
2. Paste any Solana address and press **Scan address**. A wallet takes a few seconds. An upgradeable program can take longer and adds signature dependencies.
3. Open the [PQ lab](https://lodemap-pq.vercel.app/lab) for measured signature sizes and transaction fit.
4. Or run it offline: `scripts/demo.sh` (needs [rustup](https://rustup.rs)).

## Why

Anza describes a first phase of post-quantum protection that is opt-in, through a PQ Key Registry ([Anza, 3 December 2026](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era)). A Solana address already is an Ed25519 public key, so "is this key exposed?" has no useful answer. The useful question is **what a key controls and how it is protected**. A program upgrade key held by one person matters more than an empty wallet. Lodemap ranks keys on that basis, so a team knows what to migrate first.

## What you get

| | |
| --- | --- |
| **Authority inventory** | Upgrade, mint, freeze, stake, withdraw and wallet authorities, classified as a single key, an SPL multisig (with its signers), a program-derived address, a program, immutable, or unknown. Unknown is never treated as safe. |
| **Scores you can recompute** | An integer formula with three published factors. Each report shows the factors, so you can reproduce any score by hand. No clock, no randomness. |
| **Evidence on every finding** | RPC method, account and slot. Each finding is labelled `observed` (seen on chain) or `heuristic` (inferred). |
| **Migration plan** | One step per finding, ordered by score, in neutral wording. It does not claim compatibility with the PQ Key Registry, because its specification is not final. |
| **Signature dependencies** | For programs: whether recent transactions use the Ed25519 precompile (observed) and whether the binary contains related byte patterns (heuristic). Never scored. |
| **PQ lab** | Real key generation, signing and verification for ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft). Sizes are checked against the standards. Transaction fit for legacy, v0 and v1 formats under three stated assumptions, because no public wire format exists yet. |
| **Exports** | JSON (schema-versioned), Markdown, HTML, SARIF 2.1.0 for code scanning, and CycloneDX 1.6 CBOM. |

![The PQ lab: measured sizes and timings for four signature schemes](docs/images/lab.png)

## Try it

There are four ways in. All of them run the same engine.

**1. Website.** Open the [live demo](https://lodemap-pq.vercel.app), paste an address, or open a recorded report. Recorded pages say they are recordings. A scan you start is read live and says so.

**2. Command line.** Needs [rustup](https://rustup.rs); the pinned toolchain installs on the first run, and the first build takes a few minutes.

```sh
git clone https://github.com/Subaskar-S/lodemap
cd lodemap
cargo run --release -p lodemap-cli -- scan So11111111111111111111111111111111111111112 --format md
cargo run --release -p lodemap-cli -- pq sizes
cargo run --release -p lodemap-cli -- pq fit --example sol-transfer
```

**3. Offline demo.** `scripts/demo.sh` replays recorded mainnet responses. It needs no network, no key and no RPC account, and it runs in about ten seconds after the first build. See [docs/demo.md](docs/demo.md).

**4. CI.** The GitHub Action scans a list of addresses and uploads SARIF to code scanning. It built and ran on GitHub on 16 December 2026 ([docs/github-action.md](docs/github-action.md)). The scan exits with 1 when a score reaches `--fail-on`.

## How a score is built

```text
score = role weight x control factor x value factor
```

For example, the mint authority of a recorded Token-2022 mint is held by a 1-of-6 multisig: `9,000 x 10,000 x 10,000 / 10,000^2 = 90.0` of 100. Every term is an integer in basis points (10,000 bp is 100%). The table of weights and the reason for each is in [docs/methodology.md](docs/methodology.md), and a test fails if the code and that document disagree.

## How it is verified

- **Rust:** 201 tests run offline on recorded mainnet responses: unit, property (`proptest`), snapshot (`insta`), known-answer tests for the PQ schemes (NIST ACVP and RFC 8032), and a cross-check of two ML-DSA implementations. Decoders that parse untrusted bytes have fuzz targets. Line coverage measured on 14 December 2026: 89.7% for `lodemap-core`, 91.4% for `lodemap-pq`.
- **Web:** 260 unit and component tests (96.1% of `lib/` covered), 69 browser tests on a production build including axe accessibility checks in both themes, and Lighthouse budgets in CI.
- **Contracts:** the JSON Schema and the OpenAPI document are generated from the Rust types. A test fails if the committed copy drifts, and the TypeScript types are generated from them.
- **CI:** format, `clippy -D warnings`, tests, docs, `cargo deny`, `cargo audit`, `typos`, `markdownlint` and `actionlint` on every push.

## Repository layout

```text
crates/
  lodemap-core/    domain model, RPC layer, scanners, scoring, plan, limitations
  lodemap-pq/      PQ keygen, sign, verify, sizes, transaction-fit, benchmarks
  lodemap-report/  JSON, Markdown, HTML, SARIF and CycloneDX CBOM renderers
  lodemap-cli/     the `lodemap` binary
  lodemap-api/     POST /scan, a thin HTTP function over the same engine
web/               Next.js website: reports, authority map, PQ lab, live scans
action.yml         GitHub Action
fixtures/          recorded mainnet RPC responses used by tests and the demo
docs/              method, architecture, threat model, decisions (ADRs), schemas
```

## Honest limits

The full list is in [docs/limitations.md](docs/limitations.md). The ones that matter most:

- **No PQ Key Registry integration.** Its specification is not final. Lodemap only cites the public description.
- **PQ fit results are models.** No public wire format for PQ signatures exists, so fit is reported under three stated assumptions.
- **PDAs are not followed.** A program-derived authority is scored as indirect risk and flagged unresolved. Lodemap does not resolve which program controls it.
- **No prices, key age or timelocks.** Value uses SOL balances only.
- **Signature-dependency checks are weak evidence.** A sample cannot show that a program never checks signatures. They are not scored.
- **Libraries.** `ml-dsa` (RustCrypto) states it has not been independently audited. Falcon (FN-DSA) is a draft standard. Lodemap implements no cryptographic primitive itself.
- **Only the SPL Token multisig layout is decoded.** Squads and other multisig layouts are not.

## Open-source components

PQ signatures come from reviewed libraries: [`ml-dsa`](https://crates.io/crates/ml-dsa) and [`slh-dsa`](https://crates.io/crates/slh-dsa) (RustCrypto), [`fn-dsa`](https://crates.io/crates/fn-dsa), and [`ed25519-dalek`](https://crates.io/crates/ed25519-dalek). `libcrux-ml-dsa` (Cryspen) is used in tests only. Solana types come from the `solana-*` crates. The website uses Next.js, React, Tailwind CSS and shadcn/ui. The reasons are in [docs/decisions/](docs/decisions/), and licences are checked by `cargo deny`.

## Development

Requires the pinned Rust toolchain, `cargo-nextest`, `cargo-deny`, `cargo-audit`, `taplo` and `typos`. For the website, Node and pnpm as pinned in `web/`.

```sh
cargo fmt --all --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo nextest run --workspace
cargo deny check
cd web && pnpm install --frozen-lockfile && pnpm test && pnpm build
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Report security issues as described in [SECURITY.md](SECURITY.md).

## Licence

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
