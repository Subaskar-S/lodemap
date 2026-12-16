# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [SemVer](https://semver.org/). The report JSON and the HTTP API have their own `schema_version`.

## [Unreleased]

### Added

- A "Review first" line at the top of every report and in the home-page example. It names the highest-scoring authority, how it is controlled and its score, and is computed from the findings.

### Changed

- The home page offers one-click live scans of the three sample accounts, and is about 340 px shorter at 1440 px.
- Authority map labels are larger (ring labels 13, short marker labels 15 SVG units).
- The scan bar on a report page is one row. The sample links stay on the home page.
- The workspace version is 0.1.0, so reports no longer say `Tool version: 0.0.0`.

## [0.1.0] - not yet tagged

First feature-complete build. Nothing is published to crates.io yet.

### Added

- `lodemap scan` for upgradeable programs, Token and Token-2022 mints, stake accounts, SPL Token multisigs and system wallets. Every authority carries its evidence (RPC method, account, slot) and a basis label, `observed` or `heuristic`.
- Scoring formula v0.1: integer basis points, three published factors, no clock and no randomness (ADR 0006).
- A migration plan in neutral wording. It makes no claim of compatibility with the PQ Key Registry.
- Signature-dependency checks for programs: Ed25519 precompile co-occurrence (observed) and byte patterns in the binary (heuristic). Never scored.
- Report formats: JSON (schema-versioned), Markdown, HTML, SARIF 2.1.0 and CycloneDX 1.6 CBOM.
- `lodemap pq`: real key generation, signing and verification for Ed25519, ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft), with sizes checked against the standards and transaction-fit models for legacy, v0 and v1 formats.
- `lodemap-api`: `POST /scan` behind a bearer token, with an OpenAPI 3.1 document generated from the Rust types.
- Website (Next.js): recorded reports, live scans, authority map, evidence drawer, PQ lab, method page with a score calculator, exports, light and dark themes, strict Content-Security-Policy.
- GitHub Action that scans a list of addresses and uploads SARIF to code scanning.
- Offline replay of recorded mainnet responses, used by the tests and by `scripts/demo.sh`.
- Tests: unit, property, snapshot, known-answer, cross-implementation, fuzz targets for decoders, axe accessibility checks and Lighthouse budgets.

### Known limits

See [docs/limitations.md](docs/limitations.md). In short: PDAs are not followed, only the SPL Token multisig layout is decoded, there are no prices, key age or timelocks, and PQ fit results are models.
