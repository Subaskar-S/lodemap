# Roadmap

Source of truth for tasks: `.kiro/specs/lodemap/tasks.md`. This file records progress and changes of direction.

## Status (16 December 2026)

| Phase | State | Notes |
| --- | --- | --- |
| 0 Verify and set up | Done | Contract pipeline covers the report, the PQ lab and the API (JSON Schema and OpenAPI, TypeScript types generated). |
| 1 PQ core | Done | Real keygen, sign, verify. Known-answer and cross-implementation tests. |
| 2 Transaction fit | Done | Legacy, v0, v1 under models A, B and C. |
| 3 RPC and scanners | Done | Programs, Token and Token-2022 mints, stake accounts, SPL multisigs, wallets. |
| 4 Scoring and plan | Done | Formula v0.1, integer basis points. |
| 5 Reporting and CLI | Done | JSON, Markdown, HTML, SARIF, CycloneDX CBOM. |
| 6 Signature dependencies | Done | Observed and heuristic, never scored. |
| 7 Integration and packaging | Mostly done | Open: curated public scan (7.3), demo video (7.6). Both need the maintainer. |
| 8 API and web | Mostly done | Live scans, reports, lab, exports, accessibility and performance gates. Open: partial results, live permalinks, manual screen reader pass. |
| 8b Deployment | Partial | Rollback rehearsed. Open: release workflow, observability, the replay switch on production. |
| 9 Growth | Not started | Registry integration waits for a public specification. |

CI on GitHub passed for commit `4cdacb5` on 16 December 2026: Rust gates, web gates, browser tests, markdown lint and workflow lint. The pixel-baseline job is manual and has not run.

## Changes of direction

- PDA authorities are scored as indirect risk, not as safe (ADR 0003).
- The first multisig layout is the SPL Token multisig, verified on real accounts (ADR 0003).
- PQ transaction-fit results are reported under three modelling assumptions because no public PQ wire format exists (ADR 0004).

## Phase 1 (done)

- `lodemap-pq`: real keygen, sign, verify for Ed25519, ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft). Measured sizes asserted against the standards.
- Known-answer tests (NIST ACVP keygen, RFC 8032) and an `ml-dsa` against `libcrux-ml-dsa` cross-check.
- Criterion benches and `lodemap pq sizes` / `lodemap pq bench`.
- `lodemap-core::model`: domain types, integer-only scores, JSON Schema committed and drift-tested, TypeScript types generated.
- Still open from Phase 0: OpenAPI in Phase 8.

## Phase 2 (done)

- `lodemap pq fit`: legacy, v0 and v1 sizes for a template, then with each PQ scheme under models A, B and C (ADR 0004). Method in `docs/pq-fit.md`.
- Legacy and v0 sizes match SDK serialization on eleven templates. v1 follows SIMD-0385 and v1 constraints (12 signatures, 64 addresses, 64 instructions) are reported.

## Phase 3 (done)

- `lodemap-core::rpc`: `RpcClient` trait, HTTP transport (timeout, retry with backoff and jitter, rate limit, response size limit, https only), fixture transport and a recording transport.
- `lodemap fixtures record`: scan a live address and save the RPC responses. Checked once against mainnet.
- Scanners for upgradeable programs, Token and Token-2022 mints, stake accounts, SPL multisigs and wallets, with evidence on every authority. See `docs/scanners.md`.
- Decoders checked by truncation tests, property tests and a `cargo fuzz` smoke run.
- New fixtures in `fixtures/mainnet/2026-12-13/`.
- Changes of direction: `AuthorityRole` gained `wallet-key` and `multisig-signer`; token `decimals` is optional because it is not read yet; the report schema and TypeScript types were regenerated.

## Phase 4 (done)

- `lodemap-core::score`: formula `v0.1`, integer basis points, one weight table. Each finding carries its factors so the score can be recomputed by hand. Method and rationale in `docs/methodology.md`, decision in ADR 0006.
- `lodemap-core::analyze`: findings with stable `LODE-<AREA>-<NNN>` ids, sorted by score, and `build_report`.
- `lodemap-core::plan`: one plan step per scored finding, neutral registry wording with source and date.
- `lodemap-core::limitations`: scanner limitations plus gaps that apply to the findings present.
- Property tests: score bounded, monotonic in value, deterministic, never above any single factor.
- Change of direction: `Finding` gained `factors` (schema and TypeScript types regenerated; schema version unchanged because nothing is released).

## Phase 5 (done)

- `lodemap-report`: JSON, Markdown, HTML (static, no JavaScript, escaped) and SARIF 2.1.0. SARIF output is validated against the official schema in tests. Snapshot tests with `insta`.
- `lodemap scan`: one address or `--list` with bounded concurrency, `--format`, `--out`, `--fail-on`, exit codes 0, 1, 2. A live scan of the Jupiter program matched the recorded fixture result. See `docs/cli.md`.
- `--fixtures` replays recorded responses offline; reports say so in their limitations.
- GitHub code scanning needs a SARIF physical location (verified against GitHub's SARIF documentation on 14 Dec 2026), so `--sarif-artifact` exists.

## Phase 6 (done)

- `lodemap-core::scan::sigdep`: bounded sample of recent transactions for the Ed25519 precompile (`observed`, co-occurrence only) and a byte-pattern search of the program binary (`heuristic`). Neither is scored. Bounds: 1 to 100 transactions, 30 s, 10 MiB. Failures become limitations. See `docs/signature-dependencies.md` and ADR 0007.
- `RpcClient` gained `getSignaturesForAddress` and `getTransaction` (reduced to program ids). `Report` gained `signature_dependencies`; schema and TypeScript types regenerated.
- `lodemap scan` runs it for programs (`--sample`, `--no-signature-scan`); Markdown, HTML and SARIF show it.
- New fixtures in `fixtures/mainnet/2026-12-14/` (one program, its transaction sample and binary).
- Findings from real data: the binaries of two programs that use the precompile contain none of the text patterns, so the binary check often finds little. The report says so.

## Phase 7 (in progress)

Done:

- GitHub Action (`action.yml`, `action/run.sh`) that builds from source, scans a list, uploads SARIF and fails with the scan's exit code. The script was run locally against a live endpoint (exit codes 0 and 1, SARIF with a physical location). Example workflow `.github/workflows/lodemap-example.yml`. See `docs/github-action.md`.
- `docs/architecture.md`, `docs/threat-model.md`, `docs/limitations.md`, `docs/writeup.md`, `docs/demo.md` and `scripts/demo.sh` (offline, reproducible from recorded fixtures).
  Open (need the maintainer):
- 7.3 Scan a curated set of public targets. Needs a decision on targets and on how results are shared. Only aggregate or consented results may be published.
- 7.6 Demo video.
- A check that a stranger can reproduce the demo in under 10 minutes on a clean machine. The first run of the Action on GitHub is done (16 Dec 2026): it failed once on an empty `rpc-url`, was fixed with a regression test, and then succeeded and uploaded SARIF.

## Phase 8 (in progress)

Done (recorded data only, nothing is fetched live):

- `lodemap pq lab` exports sizes, fit tables and optional release timings as one JSON document. Its JSON Schema is generated from the Rust types and committed (`docs/schema/pq-lab.schema.json`). TypeScript types are generated from it. The web app validates data against the schemas.
- `web/`: design tokens (light and dark, contrast checked), theme toggle, skip link, strict Content-Security-Policy with nonces (ADR 0008).
- Pages: home with an authority-map preview, five recorded reports (`/scan/[id]`), PQ lab (`/lab`), method, about.
- Report page: summary with distinct Ed25519 key count, findings table with filters and sort, evidence drawer with a recomputed score, authority map (keyboard operable, signer dots, text summary), signature dependencies for programs, migration plan, limitations.
- PQ lab: measured sizes against the standards, byte budget per template and model with a table, release timings with machine and library versions.
- Tests: 137 Vitest tests including Testing Library component tests.
- Live scan path on the web server (ADR 0009): `/scan/live`, typed errors for unconfigured, not found, rate limited, timeout, unreachable and invalid answers; loading state; cluster choice. Needs the API to run for real.
- Export menu (JSON download, print, CLI commands for other formats) and finding pages `/scan/[id]/finding/[findingId]` for recorded reports.
- `lodemap-api` (ADR 0010): a library plus one function, `POST /scan`, behind a bearer token. It reuses the CLI's scan, signature-dependency check and JSON renderer. 15 offline tests. Checked live on 14 Dec 2026: wallet scan, program scan (27 s) and a missing account, all through the website.
- `web/scripts/dev-live-adapter.mjs` runs the real `lodemap scan` CLI behind the ADR 0009 contract for local use. Checked on 14 Dec 2026 against mainnet-beta: a wallet scan in about 3 s and an upgradeable program scan in about 30 s, both shown as live data. One scan at a time, so it is not for production.
- Playwright with axe on a production build: 46 browser tests. The light `--risk-elevated` token was darkened because axe found 4.11:1 on the page background.
- CycloneDX 1.6 CBOM export in `lodemap-report` and `lodemap scan --format cbom` (ADR 0005, implementation notes). Output is validated against the official schema, committed under `fixtures/schemas/`.
- Quality gates run on 14 Dec 2026: `markdownlint` (now a CI job) and coverage with `cargo llvm-cov nextest` (needs the `llvm-tools-preview` component). Line coverage is 89.7% for `lodemap-core` and 91.4% for `lodemap-pq`, above the 80% target. The lowest file is `rpc/fixture.rs` at 73%. Coverage is not a CI job yet.
- Downloads for live scans: the API takes an optional `format` (json, markdown, html, sarif, cbom), and the site route `GET /scan/live/download` sends the file as an attachment. Each download runs a new scan, and the menu says so. Recorded reports keep the CLI commands.
- Private RPC endpoint set on the API project on 14 Dec 2026 (`LODEMAP_RPC_URL_MAINNET_BETA`). One timing from the maintainer's machine, through the website: an upgradeable program scan took 4.7 s (27 to 31 s on the public endpoint), and three wallet scans in a row took about 0.8 s each with no 429. These are single measurements, not a benchmark.
- OpenAPI 3.1 document for `POST /scan` (`docs/schema/openapi.json`), generated from the Rust types and guarded by a drift test. The web request types are generated from it, so `lib/api.ts` no longer hand-writes them. Done: 8.2.
- Lighthouse run on 14 Dec 2026 against the production site (default mobile emulation, headless Chrome, one run per page, not a CI budget): `/` performance 98, `/scan/token-2022-mint` 100, `/lab` 100; accessibility, best practices and SEO 100 on all three; largest contentful paint 1.0 to 1.2 s; layout shift 0; total blocking time 0 to 10 ms. Lighthouse CI budgets (`web/lighthouserc.json`) passed locally on 15 Dec 2026 (3 runs on 3 pages) and run in CI; the Playwright suite also runs in CI. Both CI jobs passed on GitHub on 16 Dec 2026. Pixel baselines (first screen of home, a report and the lab at 360, 768 and 1440 px, macOS only) run with `pnpm e2e:visual`, and `eslint-plugin-import` ordering is enforced.
- Dashboard redesign (15 Dec 2026, ADR 0011): shadcn/ui on the dark tokens, dark default, scan bar, key figures, filter rail, map and findings in one workspace, panels everywhere, new severity shapes. 171 Vitest and 57 Playwright tests pass; Lighthouse budgets pass locally.
Changes of direction:
- shadcn/ui is used since 15 Dec 2026 (ADR 0011). Parts that set inline styles (Tabs, Checkbox) are replaced because of the Content-Security-Policy. Native `<dialog>` and `<select>` stay.
- Ajv replaces zod and runs on the server only, because the CSP blocks `new Function` in the browser. ESLint forbids client components from importing the parsers.
- Pages render per request (nonce CSP), so they are not static.
Still open in Phase 8: partial scan results (`ScanProgress`), permalinks for live scans, a manual screen reader pass, and Linux pixel baselines (`docs/visual-baselines.md`).

- Report page: a notice appears when every authority is revoked (for example a token mint with both authorities set to none), so an empty-looking result reads as a good outcome. Helper `allAuthoritiesRevoked` in `web/lib/report-stats.ts`.
- Home page clarity (16 Dec 2026): a plain-words hero, a "Four ways to use Lodemap" block (website, command line, GitHub Action, HTTP API, each with its exact state and a copyable example), a how-to-read note on the authority map, a marked current page in the header, hover and press transitions, a spinner while a scan opens, and real elapsed time on the loading page. The About status list was corrected. Spec: `frontend.md` section 11. A page-change fade was tried and removed because it pushed Largest Contentful Paint over the 2.5 s budget.
- Inspector, calculator and limit switch (16 Dec 2026): on wide screens the report page has a sticky inspector for the selected authority, with the score calculation written out. The method page has a formula calculator that only offers values the engine can produce, and a test keeps it in step with `docs/methodology.md` and the recorded reports. The home size table switches between the legacy (1,232 B) and version 1 (4,096 B) limits. Transitions now wait for the page load, which fixes a light-to-dark fade on every first paint. Spec: `frontend.md` section 12.
- PQ lab comparison (16 Dec 2026): a card per scheme with sizes, standard, status and median timings, and highlight badges computed from the recorded data (a tie gives none, a debug build gives no timing badge). Model A, B and C are tabs under the Ed25519 baseline. Spec: `frontend.md` section 12.
- Web coverage gate (16 Dec 2026): `@vitest/coverage-v8` 5.1.2 (MIT, same version as Vitest, no advisories) measures `web/lib/`. On 16 Dec 2026 it was 95.5% of statements, 88.9% of branches, 96.4% of functions and 95.5% of lines, against the 80% minimum, which is now enforced by `pnpm test:coverage` in the CI web job. The lowest file is `lib/page-context.ts` (server loader, no unit test, covered by the browser tests). Rust coverage is still not a CI job.
- Risk label for scores from 70 is "High" (decided 15 Dec 2026: it is the engine's word in the CLI and SARIF; `frontend.md` updated).
- Audit and polish (16 Dec 2026): production site and live scan checked in a browser. The home page now shows the recorded result and the size table before the four-ways block. Repeated plan actions are written once and later steps say "Same action as step N". The footer has a Source link on small screens. The home pixel baselines were regenerated. A stray Vercel project (`lodemap-6g45`, HTTP 500) was deleted. `docs/operations.md` records the hosted setup; rollback and replay switch are `[VERIFY]` until rehearsed. The website project is now connected to GitHub with root directory `web`; `main` does not auto-deploy and other branches get previews (`[VERIFY]` until a branch is pushed). A firewall rule limits live scans to 12 requests per minute per IP. Linux pixel baselines are generated by a manual run of a `visual` CI job in a pinned Playwright container, so no Docker is needed locally (`docs/visual-baselines.md`, `[VERIFY]` until it runs on GitHub). All four use-case cards on the home page have a copyable example, and the ring labels on the map are small capitals.
- Text pages (16 Dec 2026): the PQ lab, Method and About pages left a wide empty strip beside narrow text. `PageShell` now takes a `contents` list that shows a sticky "On this page" rail on wide screens and one scrolling row on phones. Method puts the formula beside the worked example and the level and check lists side by side. About uses two balanced columns. PQ lab cards keep their data rows level and put highlight badges at the bottom. Method is about 440 px shorter and About about 770 px shorter at 1440 px.

- Review-first line and one-row scan bar (16 Dec 2026): reports open with a "Review first" sentence computed from the findings (`web/lib/verdict.ts`), and the scan bar on a report is one row, so the result starts about 110 px higher at 1440 px. The workspace version is now 0.1.0, so reports no longer say `0.0.0`. The recorded web fixtures keep the version that produced them.

## Next

1. Maintainer: demo video (7.6), then publish.
2. Maintainer: decide targets and consent rules for the curated scan (7.3).
3. Release v0.1.0 with a changelog (9.5, 8b.2).
4. Partial scan results and live permalinks (8.7, 8.8).
5. More multisig layouts, including Squads (9.2).
