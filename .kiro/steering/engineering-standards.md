# Engineering standards (always applied)

Goal: catch problems at the cheapest point. Compiler and linters first, then tests, then review, then production.

## Definition of done (every task)

- [ ] Builds with no warnings.
- [ ] Formatter and linters pass with zero warnings.
- [ ] New behavior has a test. Bug fixes have a regression test that failed before the fix.
- [ ] Public items documented.
- [ ] No `[VERIFY]` left unresolved on the touched area.
- [ ] Docs and `ROADMAP.md` updated.
- [ ] No fabricated data anywhere in the diff.

## Quality gates (CI must enforce, local hooks should mirror)

| Gate | Rust | Web (TypeScript) |
|---|---|---|
| Format | `cargo fmt --check`, `taplo fmt --check` | `prettier --check` |
| Lint | `cargo clippy --all-targets --all-features -- -D warnings` | `eslint --max-warnings 0` |
| Types | compiler | `tsc --noEmit` (strict) |
| Tests | `cargo nextest run` + doc tests | `vitest run`, `playwright test` |
| Coverage | `cargo llvm-cov`, minimum 80% on `lodemap-score`, `lodemap-scan`, `lodemap-pq` | `vitest --coverage`, minimum 80% on `lib/` |
| Supply chain | `cargo deny check`, `cargo audit` | `pnpm audit --prod`, lockfile frozen |
| Spelling | `typos` | `typos` |
| Docs | `cargo doc --no-deps` with `-D warnings`, `markdownlint` | `markdownlint` |
| Contract | JSON schema and OpenAPI generated from Rust must match the committed copy; TS client regenerated and diffed | same check |
| Accessibility | n/a | axe via Playwright, Lighthouse CI budgets |

## Repository formats

- `.editorconfig`: UTF-8, LF, final newline, 4 spaces Rust, 2 spaces TS/JSON/YAML/MD.
- Commits: Conventional Commits (`feat(scan): ...`, `fix(pq): ...`, `docs: ...`, `test:`, `chore:`). One logical change per commit.
- Branches: `main` protected. Short-lived `feat/*`, `fix/*`. Squash merge. PRs under about 400 changed lines.
- PR template includes: what changed, why, evidence of testing, what was not verified.
- `CODEOWNERS`, `SECURITY.md`, `CONTRIBUTING.md`, `LICENSE` (Apache-2.0), `NOTICE`.
- Architecture decisions recorded in `docs/decisions/NNNN-title.md` (context, decision, alternatives, consequences).
- Versioning: SemVer. Report JSON and API have their own `schema_version`.
- Pin everything: `rust-toolchain.toml`, `pnpm` via `packageManager` field, Node via `.nvmrc`, GitHub Actions pinned by commit SHA.

## Local automation

- Git hooks via `lefthook`: pre-commit runs format and lint on staged files; pre-push runs tests.
- Kiro hooks (create once code exists): on save of `*.rs` run `cargo fmt` and `cargo clippy`; on save of `web/**/*.{ts,tsx}` run `eslint` and `tsc --noEmit`.

## Bug-prevention practices

1. Make invalid states unrepresentable: newtypes (`Lamports`, `Slot`, `BasisPoints`), enums instead of strings, `#[non_exhaustive]` on public enums.
2. Parse, don't validate: convert external input (RPC, CLI, HTTP, files) into typed values at the boundary, then use only typed values.
3. Contract-first: Rust types are the source of truth. Generate JSON Schema and OpenAPI. Generate the TypeScript client. Never hand-write API types in the web app.
4. Deterministic by design: integer math for scores and amounts, no wall-clock or randomness in scoring, sorted outputs.
5. Record real RPC responses as fixtures. Tests run offline and fast. Live-network tests are opt-in and never gate CI.
6. Snapshot tests (`insta`) for reports and CLI output, reviewed in PRs.
7. Property tests (`proptest`) for scoring, decoders, and size calculations.
8. Fuzz decoders that parse untrusted bytes (`cargo-fuzz`).
9. Fail loudly: no silent fallbacks. Every error has a type, a message that says what to do, and is tested.
10. Timeouts, retries with backoff, and size limits on every network call and input.
11. Small crates, small functions, no global state, dependency injection via traits for RPC and clock.
12. Review checklist includes "what happens when this input is empty, huge, malformed, or hostile?"

## Dependencies

- Prefer well-maintained, widely used crates and packages. Record the reason for each non-obvious dependency in the PR.
- No cryptographic primitive is implemented in this repository. PQ and classical primitives come only from reviewed libraries.
- New dependency requires: licence compatible with Apache-2.0, recent release, no known advisories.
