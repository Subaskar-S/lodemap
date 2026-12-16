# Tasks: Lodemap

Rules for every phase: build, test, document, update `ROADMAP.md`, commit with a clear message. Do not start the next phase until the current phase's exit criteria pass. No task adds fabricated data.

## Phase 0: Verify and set up

- [x] 0.1 Record primary-source answers for every **[VERIFY]** item in `docs/sources.md`.
- [x] 0.2 Choose PQ crates (ADR 0001). Spike: sizes match the standards, two ML-DSA implementations agree.
- [x] 0.3 Choose Solana crates and RPC approach (ADR 0002). Spike: on-curve check and layouts decoded from real accounts.
- [x] 0.4 Cargo workspace, toolchain pin, `rustfmt.toml`, `deny.toml`, `LICENSE`, `SECURITY.md`, `README.md`, `ROADMAP.md`.
- [x] 0.5 CI workflow: format, clippy `-D warnings`, test, doc, `cargo deny`, `cargo audit`, web gates, and `actionlint`. All jobs green on GitHub.
- [x] 0.6 Probe RPC feasibility and record fixtures: program, programdata, authority owner, USDC and PYUSD mints, SPL multisig (2026-12-12); stake account, wallet with token holdings, Squads v4 multisig (2026-12-13).
- [x] 0.7 Tooling config: workspace lints, `taplo`, `.editorconfig`, `typos`, `markdownlint`, `lefthook`, PR template, CODEOWNERS, Conventional Commits check.
- [x] 0.8 Web tooling: pinned Node and pnpm, strict `tsconfig`, ESLint flat config, Prettier, Vitest. Playwright, axe and Lighthouse CI are added in Phase 8.
- [x] 0.9 Contract pipeline. Done: JSON Schema generated from Rust (`docs/schema/report.schema.json`, drift test), TypeScript types generated from it (`web/lib/generated/report.ts`, `pnpm gen:types:check` in CI). OpenAPI 3.1 for `POST /scan` is generated from the Rust types with a drift test (`docs/schema/openapi.json`, done with 8.1).
- [x] 0.10 Editor hooks for format and lint on save (local configuration, not committed).
- [x] 0.11 Colour contrast checked for light and dark tokens (three tokens changed); fonts are SIL OFL.
- [x] 0.12 CycloneDX 1.6 CBOM mapping (ADR 0005). CBOM renderer and `--format cbom` done on 14 Dec 2026; the website download is open under 8.8.
- **Exit:** workspace builds, CI green, all VERIFY items answered or explicitly parked, a trivial change passes every gate locally and in CI.

## Phase 1: PQ core (`lodemap-pq`, `lodemap-model`)

- [x] 1.1 Domain types with serde and JSON Schema generation. Placed in `lodemap-core::model` (solo-developer layout); split into `lodemap-model` only if needed.
- [x] 1.2 Scheme registry with standard sizes.
- [x] 1.3 ML-DSA-44 keygen, sign, verify. Round-trip and tamper tests.
- [x] 1.4 Falcon-512 and SLH-DSA-128s likewise.
- [x] 1.5 Ed25519 baseline.
- [x] 1.6 Size assertion tests against the standards.
- [x] 1.7 Known-answer tests where vectors are available.
- [x] 1.8 Criterion benchmarks for keygen, sign, verify. Record hardware and versions.
- [x] 1.9 CLI: `lodemap pq sizes`, `lodemap pq bench` (quick wall-clock timing; Criterion is `cargo bench -p lodemap-pq`).
- **Exit:** all PQ tests pass. Measured sizes match the standards. Bench output reproducible.

## Phase 2: Transaction-fit analyzer

- [x] 2.1 Transaction template format (JSON): instructions, accounts, data bytes.
- [x] 2.2 Legacy and v0 sizes computed by Lodemap and compared against SDK (bincode) serialization in tests; v1 from the SIMD-0385 layout (no SDK type).
- [x] 2.3 Fit calculation per scheme against legacy and v1 limits, with headroom.
- [x] 2.4 State modelling assumptions in the output.
- [x] 2.5 CLI: `lodemap pq fit`.
- **Exit:** fit table is correct for at least three templates, verified by tests.

## Phase 3: RPC and scanners

- [x] 3.1 `RpcClient` trait, `HttpRpc` with retry, backoff and rate limit.
- [x] 3.2 `FixtureRpc` and `fixtures record` command.
- [x] 3.3 Target resolver (R1).
- [x] 3.4 ProgramScanner (upgrade authority, immutable).
- [x] 3.5 MintScanner (Token and Token-2022 authorities).
- [x] 3.6 StakeScanner.
- [x] 3.7 WalletScanner (SOL and token balances).
- [x] 3.8 MultisigScanner for the first chosen layout.
- [x] 3.9 Decoder fuzz targets.
- [x] 3.10 Evidence attached to every finding.
- **Exit:** scanners pass fixture tests for real accounts. Unknown or malformed accounts produce clear errors.

## Phase 4: Scoring and plan

- [x] 4.1 Scoring crate, formula `v0.1`, property tests.
- [x] 4.2 `docs/methodology.md` with each weight and its rationale.
- [x] 4.3 Migration planner with neutral registry language and source citations.
- [x] 4.4 Limitations generator.
- **Exit:** same input gives same score. A reviewer can trace every score to its factors.

## Phase 5: Reporting and CLI

- [x] 5.1 JSON report with schema version.
- [x] 5.2 Markdown and HTML reports.
- [x] 5.3 SARIF 2.1.0 report; validate against the schema.
- [x] 5.4 `lodemap scan` with `--fail-on` and exit codes.
- [x] 5.5 Batch mode with concurrency.
- [x] 5.6 Snapshot tests for CLI output.
- **Exit:** one command produces a full report for a real mainnet program.

## Phase 6: Signature-dependency scanner

- [x] 6.1 Sample recent transactions for the Ed25519 precompile (observed).
- [x] 6.2 Program binary reference check (heuristic, labelled).
- [x] 6.3 Bounds on sample size and time.
- [x] 6.4 Tests with fixtures containing and not containing the precompile.
- **Exit:** results labelled correctly; no false claim of confirmation for heuristics.

## Phase 7: Integration and packaging

- [x] 7.1 GitHub Action wrapper and example workflow.
- [x] 7.2 `docs/architecture.md` with diagram, `docs/threat-model.md`, `docs/limitations.md`.
- [ ] 7.3 Scan a curated set of well-known public targets. Publish only aggregate or consented results.
- [x] 7.4 Demo script and recorded fixtures for offline demo.
- [x] 7.5 Short technical write-up (problem, method, results, limits).
- [ ] 7.6 Demo video, 3 minutes, one real scan, PQ fit table, plan.
- **Exit:** a stranger can clone, build, and reproduce the demo from the README in under 10 minutes.

## Phase 8: API and web dashboard (follows `frontend.md` build order; starts after Phase 5 passes, in parallel with Phase 6 and 7 if time allows)

- [~] 8.1 `lodemap-api`: endpoints, typed errors, rate limit, input limits, RPC allowlist, replay mode, OpenAPI. Done (ADR 0010): `POST /scan` function with typed errors (400, 401, 404, 422, 429, 502, 503, 504), bearer token, 1 KiB body limit, server-chosen RPC endpoints, two scans at a time per instance, 55 s deadline, 15 offline tests. OpenAPI 3.1 document `docs/schema/openapi.json` generated from the Rust types with a drift test. Open: per-visitor rate limit (belongs in the platform firewall), replay mode.
- [x] 8.2 Generate TypeScript client; contract drift check in CI. Done: `lib/generated/api.ts` is generated from the OpenAPI document by `pnpm gen:types`, `gen:types:check` runs in CI, and a compile-time check ties the web cluster and format lists to it.
- [x] 8.3 Tokens, type scale, layout, `AddressInput`, badges. Also theme toggle, CSP with nonces, `/method` and `/about`.
- [x] 8.4 Report page from recorded JSON; `FindingsTable`, `EvidenceDrawer`, `LimitationsPanel`. Five recorded reports; signature-dependency section for programs.
- [x] 8.5 `AuthorityMap` with table alternative and keyboard support. Signer dots for multisigs.
- [x] 8.6 PQ lab: `SizeTable`, `ByteBudget`, benchmark results page. Data from `lodemap pq lab`, with a committed JSON Schema.
- [~] 8.7 Live integration, all states (loading, partial, error, recorded, not found, rate limited). Done and checked against the deployed API on 14 Dec 2026: a wallet scan, an upgradeable program scan (27 s, with signature dependencies) and a missing account. Open: `ScanProgress` and partial results (one request today).
- [~] 8.8 Export, print stylesheet, permalinks. Done: JSON download, print button, CLI commands for Markdown, HTML and SARIF, finding pages for recorded reports. Markdown, HTML, SARIF and CBOM downloads for live scans (API `format` option, `GET /scan/live/download`, ADR 0009 addendum). Open: permalinks for live scans (need stored snapshots).
- [~] 8.9 Accessibility pass (axe + manual keyboard and screen reader), performance pass, visual baselines. Done: Playwright on a production build with axe (WCAG A and AA, 10 routes, light and dark), no sideways scroll at 360, 768 and 1440 px, clean console. Lighthouse measured once on production (scores in `ROADMAP.md`). Lighthouse CI budgets (`web/lighthouserc.json`: performance 0.9, accessibility 1, best practices and SEO 0.95, LCP 2.5 s, CLS 0.1, TBT 200 ms on `/`, `/scan/token-2022-mint`, `/lab`) pass locally and run in the CI `web` job; the Playwright tests (60 behaviour tests, plus 9 pixel tests that stay local) run in the CI `e2e` job. Both jobs passed on GitHub on 16 Dec 2026. Pixel baselines at 360, 768 and 1440 px (macOS, local only: `pnpm e2e:visual`) and `eslint-plugin-import` ordering are done. Open: manual screen reader pass, baselines in CI (need a Linux baseline set).
- **Exit:** acceptance criteria in `frontend.md` section 9 pass.

## Phase 8b: Deployment

- [~] 8b.1 Preview deploys per pull request; staging on merge; production on signed tag. Done 16 Dec 2026: website connected to GitHub, previews for non-`main` branches, no auto deploy of `main` (not yet seen on a pushed branch). Open: staging, production on a signed tag.
- [ ] 8b.2 Release workflow: binaries, SBOM, build attestations, checksums, crates.io dry run.
- [ ] 8b.3 Publish through trusted publishing (no stored registry tokens) after the first manual publish.
- [ ] 8b.4 Observability: logs, metrics, uptime and synthetic checks, alerts.
- [~] 8b.5 `docs/operations.md` runbook; rehearse rollback. Done: runbook written, rollback rehearsed (about 6 s per command, 7 s until served), replay fallback page checked locally. Open: run the replay switch on the production project.
- [ ] 8b.6 Container image (distroless, non-root) only if a container host is needed.
- **Exit:** public site and release artifacts reachable; rollback rehearsed; replay fallback verified.

## Phase 9: Growth after the first release

- [ ] 9.1 Open issues for registry integration once the specification is public.
- [ ] 9.2 More multisig layouts and Token-2022 extensions.
- [ ] 9.3 Share the write-up with the Solana community and request technical feedback.
- [ ] 9.4 Add Ed25519-PoKoS awareness if and when a specification and verifier are published.
- [ ] 9.5 Release v0.1.0 on crates.io with signed tags and changelog.

## Out of scope (parked)

C++ wrapper, WASM build, ML-KEM, custom vault or wallet, any registry transaction builder, any cryptographic primitive implementation.
