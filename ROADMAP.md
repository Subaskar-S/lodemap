# Roadmap

Source of truth for tasks: `.kiro/specs/lodemap/tasks.md`. This file is a short status and the next steps.

## Status

| Phase | State | Notes |
| --- | --- | --- |
| 0 Verify and set up | Done | Sources, ADRs, toolchain, CI, contract pipeline (JSON Schema and OpenAPI to TypeScript). |
| 1 PQ core | Done | Real keygen, sign and verify. Known-answer and cross-implementation tests. |
| 2 Transaction fit | Done | Legacy, v0 and v1 under models A, B and C. |
| 3 RPC and scanners | Done | Programs, Token and Token-2022 mints, stake accounts, SPL multisigs, wallets. |
| 4 Scoring and plan | Done | Formula v0.1, integer basis points. |
| 5 Reporting and CLI | Done | JSON, Markdown, HTML, SARIF, CycloneDX CBOM. |
| 6 Signature dependencies | Done | Observed and heuristic, never scored. |
| 7 Integration and packaging | Mostly done | Open: curated public scan (7.3) and demo video (7.6). Both need the maintainer. |
| 8 API and web | Mostly done | Live scans, reports, lab, exports, accessibility and performance gates. Open: partial results, live permalinks, manual screen reader pass. |
| 8b Deployment | Partial | Rollback rehearsed. Open: release workflow, observability, the replay switch on production. |
| 9 Growth | Not started | Registry integration waits for a public specification. |

CI passes on GitHub: Rust gates, web gates, browser tests, markdown lint and workflow lint. The pixel-baseline job is manual and has not run.

## Decisions that changed the plan

- PDA authorities are scored as indirect risk, not as safe (ADR 0003).
- The first multisig layout is the SPL Token multisig (ADR 0003).
- PQ transaction fit is reported under three assumptions because no public PQ wire format exists (ADR 0004).
- shadcn/ui is used for the web UI (ADR 0011). Ajv validates data on the server only, because the Content-Security-Policy blocks `new Function` in the browser.
- Pages render per request (nonce CSP), so they are not static.
- Risk label for scores from 70 is "High", the engine's word in the CLI and SARIF.

## Next

1. Maintainer: demo video (7.6), then publish.
2. Maintainer: choose targets and consent rules for the curated scan (7.3).
3. Release v0.1.0 with a changelog (9.5, 8b.2).
4. Partial scan results and live permalinks (8.7, 8.8).
5. More multisig layouts, including Squads (9.2).
