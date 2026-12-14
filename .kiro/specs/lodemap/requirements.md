# Requirements: Lodemap

## 1. Summary

**Lodemap** is an open-source post-quantum readiness scanner for Solana. Given a wallet, program, token, DAO or multisig address, it reads on-chain data, finds every Ed25519 authority that controls value or upgrade rights, ranks them by risk, and produces a migration plan that is aligned with Solana's published post-quantum roadmap.

**Tagline:** Know which Solana keys matter most before quantum does.

### 1.1 Problem

Solana's Phase 1 post-quantum protection (target: 31 March 2027) is opt-in. Owners and custodians must register post-quantum recovery keys in advance through the PQ Key Registry. No public tool tells a team *which* of its keys carry the most risk, or *what to migrate first*.

Every Solana address is an Ed25519 public key, so exposure is universal. The useful question is not "is this key exposed?" but "what does this key control, and how well is it protected?"

### 1.2 Source facts this spec relies on (verified 12 Dec 2026)

| Fact | Source |
| --- | --- |
| Phase 1 (assets) by 31 Mar 2027; Phase 2 (consensus, Quantumglow) by end of 2027 | Anza blog, 3 Dec 2026 |
| PQ Key Registry maps an Ed25519 key to a 32-byte Merkle root of PQ keys, derived from the existing seed phrase | Anza blog |
| Transaction v1 raises the size limit from 1,232 to 4,096 bytes | Anza blog |
| Programs that verify signatures themselves (for example bridges) need their own upgrade path | Anza blog |

Items marked **[VERIFY]** in later documents must be re-checked against the primary source during Phase 0 before any code depends on them.

## 2. Goals and non-goals

### Goals

- G1. Produce an accurate, explainable post-quantum risk report for a Solana target using only on-chain data.
- G2. Prioritise migration work by value and control structure.
- G3. Show, with real serialization and real signatures, which PQ schemes fit in a Solana transaction.
- G4. Be usable by developers (CLI, CI, JSON/SARIF) and understandable by non-developers (HTML report).
- G5. Be credible to infrastructure teams: reproducible, documented methodology, honest limits.

### Non-goals

- N1. No new cryptographic primitives. All PQ primitives come from audited or widely reviewed libraries.
- N2. No claim of compatibility with the official PQ Key Registry until its specification is public. The tool outputs a *readiness plan*, not a registry transaction.
- N3. No wallet, vault or custody product. Existing projects already cover Winternitz and LMS vaults.
- N4. No implementation of Ed25519-PoKoS. It is research-stage; Lodemap will reference it only.
- N5. No claim that current quantum computers can break Ed25519.

## 3. Users

| User | Need |
| --- | --- |
| Protocol developer | Find which program and token authorities are single-key and high-value. |
| DAO or treasury operator | Get a ranked list of keys to protect before the registry opens. |
| Custodian or exchange security team | Scan many addresses, export machine-readable results into internal tooling. |
| Security auditor | Reproducible methodology and evidence for each finding. |
| Reviewer or evaluator | See a working end-to-end result against real mainnet data in under three minutes. |

## 4. Functional requirements (EARS notation)

### R1. Target resolution

**User story:** As a user, I want to give Lodemap any Solana address and have it work out what the address is.

1. WHEN the user supplies an address, THE SYSTEM SHALL classify it as one of: system wallet, upgradeable program, token mint, stake account, multisig, or unknown.
2. WHEN classification fails or the account does not exist, THE SYSTEM SHALL return a clear error naming the cluster and address, and SHALL NOT produce a report.
3. THE SYSTEM SHALL support mainnet-beta, devnet and a user-supplied RPC URL.

### R2. Authority discovery

**User story:** As a user, I want every key that can move value or change code to be listed.

1. WHEN the target is an upgradeable program, THE SYSTEM SHALL report the upgrade authority from its ProgramData account, or report the program as immutable if none is set.
2. WHEN the target is a token mint, THE SYSTEM SHALL report mint authority and freeze authority for both Token and Token-2022 programs, and SHALL report relevant Token-2022 extension authorities that are present.
3. WHEN the target is a stake account, THE SYSTEM SHALL report staker and withdrawer authorities.
4. WHEN the target is a wallet, THE SYSTEM SHALL report SOL balance, token holdings and the owner of each token account.
5. THE SYSTEM SHALL classify every authority as `DirectKey`, `SplMultisig`, `Pda`, `Program`, `Immutable` or `Unknown` as defined in `docs/decisions/0003-authority-classification.md`, using an on-curve check and account owner and layout.
6. WHEN an authority is an SPL Token multisig, THE SYSTEM SHALL report the threshold, the member count and each member key with its own classification.
7. WHEN an authority is a program-derived address (off-curve), THE SYSTEM SHALL report it as indirect risk with the flag `unresolved` unless the controlling program is identified, and SHALL NOT treat it as quantum-safe.
8. THE SYSTEM SHALL record, for every finding, the RPC method, slot and account address used as evidence.

### R3. Signature-dependency detection

**User story:** As a program developer, I want to know if my program or its users depend on Ed25519 signature verification in ways the registry will not cover.

1. WHEN scanning a program, THE SYSTEM SHALL check a bounded sample of recent transactions for use of the Ed25519 signature-verification precompile and report the count and sample signatures. **[VERIFY precompile address and data layout]**
2. WHEN scanning a program binary, THE SYSTEM SHOULD flag references to Ed25519 or curve-related syscalls as "possible in-program signature checks".
3. THE SYSTEM SHALL label each result as *observed* (seen on-chain) or *heuristic* (inferred), and SHALL NOT present heuristics as confirmed.

### R4. Risk scoring

**User story:** As a user, I want a score I can explain to my team.

1. THE SYSTEM SHALL compute a score per authority from documented factors: value controlled, authority type weight, control structure (single key, multisig, timelock), and key age or activity where available.
2. THE SYSTEM SHALL publish the scoring formula and weights in documentation and embed the formula version in every report.
3. WHEN value cannot be priced, THE SYSTEM SHALL report raw amounts and mark USD value as unavailable. It SHALL NOT estimate prices silently.
4. THE SYSTEM SHALL produce identical scores for identical inputs (deterministic).

### R5. PQ scheme fit analysis

**User story:** As a developer, I want to know which PQ signature schemes fit in my transaction.

1. THE SYSTEM SHALL generate real keys and signatures for ML-DSA-44, Falcon-512 and SLH-DSA-128s using maintained libraries, and report measured public-key and signature sizes.
2. THE SYSTEM SHALL compare measured sizes against the published FIPS 204/205 values and fail its test suite on any mismatch.
3. WHEN given a transaction template (instruction count, account count, data bytes), THE SYSTEM SHALL compute the serialized size (legacy and v0 through the Solana SDK, v1 from the SIMD-0385 wire layout) and report it against the 1,232-byte legacy limit and the 4,096-byte v1 limit (verified, see `docs/sources.md`), under the modelling assumptions in `docs/decisions/0004-pq-fit-model.md`.
4. THE SYSTEM SHALL label Falcon-512 (FN-DSA) as a draft standard wherever it appears.
5. THE SYSTEM SHALL report a pass or fail per scheme and model, and the number of bytes of headroom.
6. THE SYSTEM SHALL keep this analysis independent of the RPC scanner so it can be used as a library.

### R6. Migration plan

**User story:** As a user, I want clear next steps.

1. THE SYSTEM SHALL output an ordered list of actions: which authority to protect first and why, with the evidence for each.
2. THE SYSTEM SHALL describe, in neutral language, how each action relates to the PQ Key Registry as publicly described, and SHALL state that the registry specification may change.
3. THE SYSTEM SHALL NOT generate registry transactions or claim registry compatibility.

### R7. Reporting and integration

1. THE SYSTEM SHALL export reports as JSON (schema versioned), Markdown, HTML and SARIF 2.1.0.
2. THE SYSTEM SHALL provide a CLI with stable exit codes: 0 no findings above threshold, 1 findings above threshold, 2 error.
3. THE SYSTEM SHALL provide a GitHub Action that runs Lodemap on a list of addresses and uploads SARIF.
4. WHEN scanning multiple targets, THE SYSTEM SHALL process them concurrently with rate limiting and retry with backoff.

### R8. Web dashboard (after core is complete)

1. THE SYSTEM SHOULD provide a read-only web dashboard where a user pastes an address and sees the report.
2. THE SYSTEM SHALL NOT request wallet connection or any private key in any component.

## 5. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR1 Security | No private key or seed phrase is ever read, requested or logged. Read-only RPC only. Dependencies pinned and audited with `cargo audit` and `cargo deny` in CI. |
| NFR2 Correctness | Every finding links to evidence. Unit, integration (recorded RPC fixtures) and property tests. Known-answer tests for PQ schemes. |
| NFR3 Reproducibility | Benchmarks run through Criterion with machine info recorded. Reports include tool version, formula version, cluster and slot. |
| NFR4 Performance | Single-address scan under 10 s on a public RPC with default settings. 100-address batch under 3 min with rate limiting. |
| NFR5 Honesty | Every report contains a limitations section. No fabricated data. Heuristics are labelled. |
| NFR6 Licensing | Apache-2.0. Third-party licences listed. |
| NFR7 Documentation | README, architecture doc, methodology doc, threat model, contribution guide, security policy. |
| NFR8 Portability | Builds on macOS and Linux with stable Rust. |

## 6. Success criteria

1. A reviewer can run one command against a real mainnet program and see: authority, control structure, risk score, evidence, and migration order.
2. The PQ fit table shows measured sizes that match the NIST standards.
3. Test suite and CI pass. Zero fabricated numbers in any output.
4. README states what is new, what is not, and what is not yet verifiable.

## 7. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Registry spec changes | Plan guidance goes stale | Plan outputs reference sources and a spec date; no registry claims |
| Public RPC rate limits | Slow or failing scans | Configurable RPC, caching, backoff, recorded fixtures for demo |
| Price data unreliable | Misleading USD values | Optional, labelled, off by default |
| Heuristic false positives | Loss of credibility | Observed vs heuristic labels; conservative defaults |
| Scope creep | Unfinished product | Phase gates in tasks.md; web UI only after core passes |
