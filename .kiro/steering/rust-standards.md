---
inclusion: fileMatch
fileMatchPattern: "**/*.rs"
---

# Rust standards

## Toolchain and workspace

- Stable Rust, edition 2024 **[VERIFY current stable and edition in Phase 0]**. Pin in `rust-toolchain.toml` with `rustfmt` and `clippy` components. Set `rust-version` (MSRV) in the workspace `Cargo.toml`.
- One workspace; shared dependency versions in `[workspace.dependencies]`; shared lints in `[workspace.lints]`; each crate has `[lints] workspace = true`.
- Resolver 3 or the current default for the edition.

## Lints (workspace level)

```toml
[workspace.lints.rust]
unsafe_code = "forbid"
missing_docs = "warn"
unused_must_use = "deny"
rust_2018_idioms = { level = "warn", priority = -1 }

[workspace.lints.clippy]
all = { level = "warn", priority = -1 }
pedantic = { level = "warn", priority = -1 }
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"
todo = "deny"
unimplemented = "deny"
dbg_macro = "deny"
print_stdout = "deny"      # allowed only in lodemap-cli via #![allow]
print_stderr = "deny"
indexing_slicing = "deny"
arithmetic_side_effects = "deny"
as_conversions = "deny"
float_arithmetic = "deny"  # scoring and amounts use integers
```

Exceptions require a local `#[allow(...)]` with a comment explaining why. Tests may allow `unwrap_used` and `expect_used` at module level.

## Formatting (`rustfmt.toml`)

`edition = "2024"`, `max_width = 100`, `use_small_heuristics = "Max"`, `newline_style = "Unix"`. Use only stable rustfmt options. TOML formatted with `taplo`.

## Errors

- Library crates: `thiserror` enums, one error type per crate, `#[non_exhaustive]`, no `anyhow`.
- Binary crate (`lodemap-cli`) only: `anyhow` or `miette` for top-level context.
- Never `unwrap` or `expect` outside tests. Never `panic!` for input problems.
- Error messages: say what failed, which input, and what to try. No trailing punctuation noise, no apologies.

## Types

- Newtypes for domain values: `Lamports(u64)`, `Slot(u64)`, `BasisPoints(u16)`, `Address([u8; 32])`.
- Amounts and scores use integers. Use `checked_*`, `saturating_*`, or `u128` intermediates. No floating point in value accounting or scoring.
- Public enums and structs that may grow: `#[non_exhaustive]`.
- External input structs: `#[serde(deny_unknown_fields)]`. Internal output structs: stable field order.
- Derive `Debug` manually (redacted) on any type that could ever hold secret material.

## Async and I/O

- `tokio` runtime; no blocking calls inside async functions (use `spawn_blocking` for CPU-heavy work such as benchmarks).
- Every network call has a timeout, a retry policy with exponential backoff and jitter, and a response-size limit.
- RPC and clock accessed only through traits (`RpcClient`, `Clock`) so tests inject fakes.
- No global mutable state. No `lazy_static` for mutable data.

## Logging

- `tracing` with structured fields. No `println!` in libraries. Never log addresses of users in hosted mode at info level without need; never log secrets.

## Cryptography

- No custom primitives. Use only the libraries chosen in `docs/decisions/0001-pq-libraries.md`.
- Key material types implement `Zeroize` and `ZeroizeOnDrop`. Use constant-time comparison from the library for secrets.
- Test with known-answer vectors where the library exposes them. Always include a tamper test (modified message must fail).
- Randomness only from `OsRng` or the library default; never seed from time.

## Testing

- Unit tests beside code, integration tests in `tests/`, fixtures in `fixtures/` with a `README` stating source cluster, slot, date.
- `cargo nextest` for speed. `proptest` for properties, `insta` for snapshots, `cargo-fuzz` for decoders.
- Naming: `fn <unit>_<condition>_<expected>()`.
- Benchmarks: `criterion`, never run in CI gating. Results are recorded with hardware and versions.

## Documentation

- Every public item has a doc comment with a short example where useful. `# Errors` and `# Panics` sections where relevant. Doc tests must pass.

## Review checklist for Rust diffs

1. Any `unwrap`, `expect`, indexing, `as` cast, or float in value math? Remove it.
2. Any new public item without docs or tests?
3. Any external input not parsed into a type at the boundary?
4. Any network call without timeout and limit?
5. Any output that depends on ordering, time, or randomness without being fixed?
