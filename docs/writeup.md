# Lodemap: a post-quantum key inventory for Solana

## Problem

A Solana address is an Ed25519 public key. For that reason "which addresses are exposed to a future quantum computer" has no useful answer: all of them are, in the same way. The useful question is what a key controls and how it is protected, so that owners can decide what to migrate first. Anza describes an opt-in PQ Key Registry as the first step of Solana's post-quantum path (Anza, "Solana's post-quantum path in the AI era", 3 December 2026). Its specification is not final, and Lodemap claims no compatibility with it. No quantum computer is known to break Ed25519 today.

## What Lodemap does

Given an address, Lodemap reads public on-chain data and reports:

1. **Authorities.** Which keys can act on the target (upgrade, mint, freeze, stake, withdraw, wallet) and how each is controlled: one Ed25519 key, an SPL multisig of Ed25519 keys, a PDA (no private key, risk passes to a program), a program, none, or unknown. Each authority carries its evidence: RPC method, account and slot.
2. **A score per authority.** An integer formula with three published factors (`docs/methodology.md`). A reviewer can recompute any score by hand from the factors in the report.
3. **A migration plan.** Ordered by score, in neutral language, citing the public registry description and saying its specification is not final.
4. **Signature dependencies.** For programs: how many sampled recent transactions also contain an Ed25519 precompile instruction (observed), and which signature-related byte patterns the program binary contains (heuristic). Neither is scored.
5. **Limitations.** Every report lists what it could not see.

A separate lab measures real PQ key and signature sizes from the libraries in ADR 0001, and checks whether they fit Solana's transaction limits under three labelled modelling assumptions, because no public wire format for PQ signatures exists.

Outputs are JSON (schema-versioned), Markdown, HTML, SARIF 2.1.0 and a CycloneDX 1.6 CBOM. A GitHub Action uploads SARIF to code scanning.

## Method in brief

- **Read-only.** Five JSON-RPC methods. No signing, no sending, no key handling.
- **Typed at the edge.** RPC responses become typed values, with length and tag checks, truncation tests, property tests and a fuzz target on the decoders.
- **Deterministic.** Integer scores, sorted outputs, no clock or randomness in scoring. The same input gives the same bytes.
- **Honest labels.** Every result is `observed` (seen on chain) or `heuristic` (inferred). A heuristic never changes a score and is never called confirmation.
- **Offline tests.** Real mainnet responses are recorded as fixtures and replayed. A replayed report says so.

## Results

These come from the recorded fixtures in this repository and can be reproduced with `scripts/demo.sh`. They are public chain data about three accounts. They describe how authorities are controlled. They are not judgments of their owners.

**Measured sizes** (real keys and signatures; Falcon-512 is a draft standard):

| Scheme | Public key | Signature |
| --- | --- | --- |
| Ed25519 | 32 B | 64 B |
| ML-DSA-44 | 1,312 B | 2,420 B |
| SLH-DSA-SHA2-128s | 32 B | 7,856 B |
| Falcon-512 (draft) | 897 B | 666 B |

**Transaction fit.** For a one-signer SOL transfer (215 bytes legacy, 217 v0, 220 v1 with Ed25519), ML-DSA-44 reaches 2,571 to 2,576 bytes if only its signature is added (model A) and 3,851 to 3,888 bytes if its public key is carried as well (models B and C). That exceeds the 1,232-byte legacy and v0 limit and fits the 4,096-byte v1 limit. SLH-DSA-SHA2-128s needs about 8,000 bytes in every model and fits no format. Falcon-512 (draft) fits the legacy limit only under model A. These are models. No result means a transaction is valid on Solana.

**A token mint** (`EPjFWdd5...Dt1v`, slot 480,507,928). Its mint and freeze authorities are SPL Token multisigs, 2 of 4, with four on-curve Ed25519 signers. Scores: mint authority 76.5 of 100 (role weight 90.0%, control factor 85.0%, value factor not applicable), freeze authority 42.5 of 100. The control factor is below 100% only because two signatures are needed. The signers are still Ed25519 keys.

**An upgradeable program** (`JUP6Lkb...aV4`). Its upgrade authority is a system-owned account with no data that is off the Ed25519 curve, a PDA. No private key exists for it, so control passes to whichever program can sign for it. Lodemap scores it 40.0 of 100, below a direct key and above zero, flagged as unresolved, and does not try to find the controlling program.

**Signature dependencies of another program** (`DoVEsk76...97e`, recorded 14 Dec 2026). All 20 of its 20 most recent successful transactions also contain an Ed25519 precompile instruction (observed co-occurrence, slots 481,387,651 to 481,387,704). Its binary (381,201 bytes without padding) contains the 32 bytes of the Instructions sysvar id once and none of the other patterns (heuristic). Of three programs examined while building the check, the binaries of two contained none of the text patterns, so the binary check can find little, and the report says so.

## What this does not show

- It does not show that any program or key is unsafe. Scores rank authorities for review.
- A multisig of Ed25519 keys is still Ed25519. The multisig factor models simultaneous compromise of several keys.
- It does not follow PDAs to their controlling programs, read prices, detect timelocks or read key age.
- The transaction sample cannot show that a program never uses signature checks. The binary search cannot show it either.
- The PQ fit results are models.

The full list is in `docs/limitations.md`. The threat model is in `docs/threat-model.md`.

## Open items

- Following PDAs and Squads multisigs. Only the SPL Token multisig layout is decoded.
- Open access to the hosted API. It needs a token today. The website calls it on the server, so a visitor does not need one.
- A published binary release. The tool is built from source today (`cargo run -p lodemap-cli`).
- Coverage of the Rust crates as a CI job. It was measured once on 14 Dec 2026 (89.7% for `lodemap-core`, 91.4% for `lodemap-pq`). Web coverage is a CI gate.
- A scan of a curated public set, published only as aggregate or consented results.
- Prices, key age and timelocks, which would sharpen the value factor.
