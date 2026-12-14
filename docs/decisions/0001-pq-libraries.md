# 0001. Post-quantum libraries

Date: 2026-12-12. Status: accepted.

## Context

Lodemap never implements cryptographic primitives. It needs real key generation, signing and verification for ML-DSA-44, SLH-DSA-128s, Falcon-512 and Ed25519, to measure sizes and timings and to prove the size table against the standards.

## Candidates checked (crates.io, 12 Dec 2026)

| Crate | Scheme | Version | Licence | Notes |
| --- | --- | --- | --- | --- |
| `ml-dsa` | ML-DSA | 0.1.3 | Apache-2.0 OR MIT | RustCrypto. README states it has **never been independently audited** |
| `libcrux-ml-dsa` | ML-DSA | 0.0.13 | Apache-2.0 | Cryspen, formally verified approach. Different codebase from `ml-dsa` |
| `slh-dsa` | SLH-DSA | 0.2.0 | Apache-2.0 OR MIT | RustCrypto. Allocates signatures on the stack |
| `fn-dsa` | Falcon / FN-DSA | 0.4.0 | Unlicense | Written by a Falcon co-designer. FN-DSA standard is still a draft, keys may not match the final standard |
| `pqcrypto-falcon` | Falcon | 0.4.1 | MIT OR Apache-2.0 | C bindings (PQClean). No release since Aug 2025 |
| `falcon-rust` | Falcon | 0.3.1 | MIT | Low adoption |
| `ed25519-dalek` | Ed25519 | 3.0.0 | BSD-3-Clause | Widely used |

## Spike result (run 12 Dec 2026, scratch project)

- Ed25519: key 32 B, signature 64 B.
- ML-DSA-44: key 1,312 B, signature 2,420 B. Matches FIPS 204.
- `ml-dsa` and `libcrux-ml-dsa` produced **identical public keys from the same seed**. A signature from each verified under the other.
- SLH-DSA-SHA2-128s: key 32 B, signature 7,856 B. Matches FIPS 205.
- Falcon-512 (`fn-dsa`): key 897 B, signature 666 B. A tampered message failed verification.

## Decision

- Primary: `ml-dsa`, `slh-dsa`, `fn-dsa`, `ed25519-dalek`.
- `libcrux-ml-dsa` as a **dev-dependency** for cross-implementation tests (key equality from the same seed, mutual signature verification).
- Falcon is labelled **draft (FN-DSA, FIPS 206 pending)** everywhere it appears.
- Known-answer tests from NIST ACVP vectors are added where a library exposes them (Phase 1).

## Consequences

- Dependency feature selection must avoid pulling old `rand_core` versions twice: `fn-dsa` uses `rand_core` 0.6, the RustCrypto crates use 0.10. Expect duplicate versions; `cargo deny` warns, not denies.
- The unaudited status of `ml-dsa` is stated in the README and reports.
- SLH-DSA stack usage must be tested in the serverless environment.

## Phase 1 notes (13 Dec 2026)

- Known-answer tests: ML-DSA-44 key generation (25 vectors) and SLH-DSA-SHA2-128s key generation (10 vectors) from NIST ACVP-Server, plus RFC 8032 test 1 for Ed25519. Vectors are in `fixtures/kat/`. Falcon-512 has no known-answer test because FN-DSA is a draft with no final vectors.
- `cargo audit` reports `proc-macro-error2` as unmaintained (RUSTSEC-2026-0173). It comes only through the dev-dependency `libcrux-ml-dsa`, so it is not in the `lodemap` binary. Revisit when `libcrux-ml-dsa` drops it.
