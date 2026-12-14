# Design: Lodemap

## 1. Architecture overview

Lodemap is a Rust workspace with strict layering. The PQ analysis crate has no Solana RPC dependency. The scanner crates have no PQ dependency. The report crate depends only on the domain model.

```mermaid
flowchart LR
    CLI[lodemap-cli] --> ORCH[lodemap-core: orchestrator]
    ACTION[GitHub Action] --> CLI
    WEB[web dashboard, later] --> API[lodemap-api, later]
    API --> ORCH
    ORCH --> RES[Target resolver]
    ORCH --> SCAN[Scanners]
    ORCH --> SCORE[Risk scoring]
    ORCH --> PLAN[Migration planner]
    SCAN --> RPC[lodemap-rpc: Solana RPC trait]
    RPC --> NET[(Solana RPC / fixtures)]
    ORCH --> PQ[lodemap-pq: sizes, tx fit, benchmarks]
    ORCH --> REP[lodemap-report: JSON, MD, HTML, SARIF]
```

## 2. Workspace layout

> Solo-developer update: start with four crates (`lodemap-core`, `lodemap-pq`, `lodemap-report`, `lodemap-cli`) plus `api/` (serverless Rust functions) and `web/`. `lodemap-core` holds the model, RPC trait, scanners, scoring and plan. Split further only when a crate becomes hard to test. The nine-crate layout below is the long-term shape.

```text
lodemap/
  Cargo.toml                 # workspace
  crates/
    lodemap-model/             # domain types, no I/O
    lodemap-rpc/               # RpcClient trait, HTTP impl, fixture impl
    lodemap-scan/              # scanners: program, mint, stake, wallet, multisig, sigdeps
    lodemap-score/             # scoring formula, versioned
    lodemap-plan/              # migration plan generation
    lodemap-pq/                # ML-DSA-44, Falcon-512, SLH-DSA-128s, Ed25519, tx-fit, benches
    lodemap-report/            # JSON, Markdown, HTML, SARIF
    lodemap-cli/               # binary: `lodemap`
  fixtures/                  # recorded RPC responses (real, dated, with source slot)
  docs/                      # architecture, methodology, threat model, limitations
  .github/workflows/         # CI, audit, action example
  web/                       # added only after core is complete
```

## 3. Domain model (`lodemap-model`)

```rust
pub struct Target { pub address: Pubkey, pub kind: TargetKind, pub cluster: Cluster }

pub enum TargetKind { SystemWallet, UpgradeableProgram, TokenMint, StakeAccount, Multisig, Unknown }

pub struct Authority {
    pub role: AuthorityRole,          // UpgradeAuthority, MintAuthority, FreezeAuthority, Staker, Withdrawer, TokenOwner, ...
    pub key: Pubkey,
    pub control: ControlStructure,    // SingleKey | Multisig{threshold,members} | Pda | Immutable | Unknown
    pub evidence: Vec<Evidence>,
}

pub struct Evidence { pub rpc_method: String, pub account: Pubkey, pub slot: u64, pub note: String }

pub struct Finding {
    pub id: String,                   // stable, e.g. LODE-UPG-001
    pub authority: Authority,
    pub value: Option<ValueExposure>, // raw amounts; USD optional
    pub basis: Basis,                 // Observed | Heuristic
    pub score: Score,
}

pub struct Report {
    pub schema_version: String, pub tool_version: String, pub formula_version: String,
    pub target: Target, pub slot: u64, pub findings: Vec<Finding>,
    pub plan: Vec<PlanStep>, pub pq_fit: Option<PqFitTable>, pub limitations: Vec<String>,
}
```

All types derive `Serialize`/`Deserialize`. The JSON schema is generated from these types and versioned.

## 4. RPC layer (`lodemap-rpc`)

- `trait RpcClient` with the minimal methods used: `get_account`, `get_multiple_accounts`, `get_token_accounts_by_owner`, `get_signatures_for_address`, `get_transaction`, `get_slot`.
- `HttpRpc` implementation over JSON-RPC with timeouts, retry with exponential backoff and jitter, and a token-bucket rate limiter.
- `FixtureRpc` replays recorded responses so tests and demos are deterministic and offline.
- Parsed account layouts (BPF upgradeable loader, SPL Token, Token-2022, stake) are decoded with official Solana crates rather than hand-written parsers wherever a crate exists.

## 5. Scanners (`lodemap-scan`)

Each scanner implements `trait Scanner { fn applies_to(&Target) -> bool; async fn scan(&Ctx, &Target) -> Vec<Authority> }`.

| Scanner | Reads | Output |
| --- | --- | --- |
| ProgramScanner | Program account, ProgramData | Upgrade authority or immutable |
| MintScanner | Mint account (Token, Token-2022) | Mint, freeze, extension authorities |
| StakeScanner | Stake account | Staker, withdrawer |
| WalletScanner | Balance, token accounts | Value exposure, token owners |
| MultisigScanner | Known multisig account layouts **[VERIFY: which to support, e.g. Squads v4, SPL multisig]** | Threshold, members, timelock if present |
| SigDepScanner | Recent transactions, program binary | Ed25519 precompile usage (observed), syscall references (heuristic) |

Scanners never mutate state and never accept keys.

## 6. Risk scoring (`lodemap-score`)

Transparent, linear, versioned. Formula version `v0.1`.

```text
score_bp = clamp( W_role * F_control * F_value / SCALE , 0, 10_000 )   // integer basis points
score    = score_bp / 100                                               // display only, one decimal
```

All factors are integers (basis points). No floating point is used, so results are identical on every platform.

| Factor | Definition |
| --- | --- |
| W_role | Weight by authority type. Upgrade authority and mint authority high; freeze and staker medium; token owner scaled by balance. |
| F_control | `DirectKey` = 1.0. `SplMultisig` = 1.0 minus a documented reduction by threshold and members. `Pda` = below a direct key but above zero and flagged `unresolved` (control passes to a program; see `docs/decisions/0003-authority-classification.md`). Timelock reduces further. `Immutable` = 0 for that role. |
| F_value | Monotonic, saturating function of value controlled. Raw units are used when no price is available. |

Rules:

- Weights live in one reviewed table, with a rationale for each, in `docs/methodology.md`.
- A multisig of Ed25519 keys is still Ed25519. The reduction reflects operational risk of simultaneous key compromise, not quantum immunity. The report states this.
- Scoring is a pure function. Same input gives the same output.

## 7. PQ analysis (`lodemap-pq`)

Independent library crate. Provides:

1. **Scheme registry.** Name, standard, security category, public-key and signature sizes (expected values from the standards).
2. **Real implementations through libraries.** ML-DSA-44 and SLH-DSA from RustCrypto crates. Falcon-512 from a maintained crate. Ed25519 from `ed25519-dalek`. **[VERIFY crate names, versions, and maintenance status in Phase 0.]**
3. **Size check.** Generate keys and signatures, compare with the standard. Tests fail on mismatch.
4. **Transaction-fit analyzer.** Build a message with the Solana SDK using a user-supplied template, add a signature slot of the chosen scheme size, serialize, and compare to both limits.
5. **Benchmarks.** Criterion benches for keygen, sign, verify. Output includes hardware info and versions. No numbers appear in docs unless produced by these benches.

```text
Template: 2 instructions, 6 accounts, 120 data bytes
Scheme        sig B   pk B   total B   legacy 1232   v1 4096   headroom
Ed25519          64     32       ...   pass          pass      ...
Falcon-512      666    897       ...   [measured]    [measured]
ML-DSA-44     2,420  1,312       ...   [measured]    [measured]
SLH-DSA-128s  7,856     32       ...   [measured]    [measured]
```

Values in brackets are produced at runtime. The table above is illustrative, not data.

Note: verified on 12 Dec 2026 that SIMD-0385 (transaction v1) carries only 64-byte Ed25519 signatures and 32-byte addresses. No public format exists for PQ signatures or keys. The analyzer therefore reports three labelled models (signature only; signature and key replace the address; signature and key in addition) as defined in `docs/decisions/0004-pq-fit-model.md`, and never claims validity on Solana.

v1 size formula from SIMD-0385: 1 (version) + 3 (header) + 4 (config mask) + 32 (lifetime) + 1 (instruction count) + 1 (address count) + 32 per address + 4 per set config bit + 4 per instruction header + account indexes + instruction data + 64 per signature. Limits: 4,096 bytes, 12 signatures, 64 addresses, 64 instructions.

## 8. Migration planner (`lodemap-plan`)

- Input: findings with scores.
- Output: ordered `PlanStep`s: *what*, *why* (evidence reference), *suggested control change* (for example move upgrade authority behind a multisig or timelock; prepare registry registration for operational wallets), and *dependency* on public registry availability.
- Language rule: describes the registry only as Anza has publicly described it (derive PQ keys from the seed, register a 32-byte commitment authorised by the current Ed25519 signature) and cites the source and date.

## 9. Reporting (`lodemap-report`)

- JSON (primary, schema-versioned).
- Markdown (for PRs and issues).
- HTML (single static file, no JavaScript required, suitable for sharing).
- SARIF 2.1.0 (for GitHub code scanning). Each finding maps to a rule id with help text.
- Every report ends with a limitations section generated from the findings (for example "USD value unavailable", "multisig layout not recognised").

## 10. CLI (`lodemap-cli`)

```text
lodemap scan <ADDRESS> [--cluster mainnet-beta|devnet] [--rpc URL] [--format json|md|html|sarif] [--out FILE] [--fail-on SCORE]
lodemap scan --list addresses.txt --concurrency 4
lodemap pq sizes
lodemap pq fit --template tx.json
lodemap pq bench          # runs Criterion subset
lodemap fixtures record <ADDRESS> --out fixtures/NAME
```

Exit codes: 0 ok, 1 findings at or above `--fail-on`, 2 error.

## 11. Web dashboard (phase after core)

Full plan in `frontend.md`. Next.js and TypeScript, read-only, no wallet adapter. The API (`lodemap-api`, axum) wraps the same scanner library; types and client are generated from the Rust OpenAPI document. Standards in `.kiro/steering/`. UI work starts only after the core exit criteria are met, except the contract and fixtures it depends on.

## 12. Security and threat model

| Threat | Control |
| --- | --- |
| Secret exposure | No code path accepts private keys. Lint check forbids reading keypair files. |
| Malicious RPC returns crafted data | Strict decoding, bounds checks, fuzz tests on decoders, report records which RPC was used. |
| Supply chain | `cargo deny`, `cargo audit`, lockfile committed, minimal dependencies, Dependabot. |
| Misleading output | Observed vs heuristic labels, evidence on every finding, limitations section. |
| SSRF via user RPC URL in hosted mode | Hosted mode uses a fixed allowlist of RPC endpoints. |
| Resource exhaustion | Timeouts, concurrency limits, bounded sampling in SigDepScanner. |

## 13. Testing strategy

| Layer | Approach |
| --- | --- |
| Decoders | Unit tests with real recorded account bytes. Fuzz with `cargo-fuzz`. |
| Scanners | Fixture-driven integration tests using `FixtureRpc`. |
| Scoring | Property tests: monotonic in value, deterministic, bounded 0..100. |
| PQ | Known-answer tests from NIST ACVP vectors where the crate exposes them. Size assertions. Round-trip sign and verify. Tamper test: modified message fails. |
| Tx fit | Compare serialized size to `bincode`/SDK serialization of the same message. |
| CLI | Snapshot tests of outputs from fixtures. |
| CI | fmt, clippy `-D warnings`, test, audit, deny, docs build, on macOS and Linux. |

## 14. Open questions (resolve in Phase 0)

1. Exact transaction v1 size limit and how a PQ signature and public key are carried. [VERIFY]
2. Which multisig layouts to support first.
3. Ed25519 precompile address and instruction data layout. [VERIFY]
4. Best-maintained Falcon-512 crate and licence.
5. Whether price data is used at all, and from which source.
6. RPC provider for demo (public endpoint limits; recorded fixtures as fallback).
