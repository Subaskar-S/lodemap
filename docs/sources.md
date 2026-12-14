# Verified sources

Every claim the project relies on, with the evidence and date. Checked on 12 Dec 2026 unless noted. Re-verify anything older than 90 days before a release.

## Status of `[VERIFY]` items from the spec

| # | Item | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Transaction v1 size limit | **4,096 bytes** (legacy and v0 stay at 1,232) | [SIMD-0385](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0385-transaction-v1.md) (status: Activated), [SIMD-0296](https://github.com/solana-foundation/solana-improvement-documents/blob/main/proposals/0296-larger-transactions.md) (file status: Review, may be stale), [Solana docs](https://solana.com/docs/core/transactions/transaction-structure), [Anza blog](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era) |
| 2 | How a PQ signature or public key is carried in a transaction | **Not specified.** The v1 wire format carries signatures as `[[u8; 64]]` (Ed25519) and addresses as 32 bytes. Anza says Falcon, XMSS and the smallest ML-DSA signatures "now fit", and its private prototype cluster used Falcon-512 in transactions. No public wire format exists | SIMD-0385 text; Anza blog. Fit analysis therefore uses labelled **modelling assumptions** (see `docs/decisions/0004-pq-fit-model.md`) |
| 3 | v1 constraints that affect fit | Max 12 signatures, 64 addresses, 64 instructions, 255 accounts per instruction | SIMD-0385 "Transaction Constraints" table |
| 4 | Ed25519 precompile program id | `Ed25519SigVerify111111111111111111111111111` | Printed from `solana-sdk-ids` 3.1.0 in a spike |
| 5 | Ed25519 precompile instruction data layout | `[num_signatures: u8][padding: u8]` followed by 14-byte offset structs (7 little-endian `u16` fields: signature offset and instruction index, public key offset and instruction index, message offset, size, and instruction index) | Source of `solana-ed25519-program` 3.0.0 |
| 6 | PQ Key Registry description | Maps an Ed25519 key to a set of PQ public keys. Wallet derives PQ keys from its existing seed phrase, registers a 32-byte Merkle root commitment authorised by its current signature, with a refundable deposit of about 0.0014 SOL. Phase 1 target: 31 March 2027. Specification not final | [Anza blog, 3 Dec 2026](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era) |
| 7 | Falcon-512 library | `fn-dsa` 0.4.0 (Unlicense). Key 897 B, signature 666 B. Upstream warns the FN-DSA standard is a draft and keys may not interoperate with the final standard | Spike run 12 Dec 2026; crate docs |
| 8 | Other PQ sizes | ML-DSA-44: key 1,312 B, signature 2,420 B. SLH-DSA-SHA2-128s: key 32 B, signature 7,856 B | Spike run; matches FIPS 204 and FIPS 205 |
| 9 | Rust toolchain | Stable 1.100.1 (released 25 Nov 2026). Edition 2024 | static.rust-lang.org channel manifest |
| 10 | CycloneDX CBOM | CycloneDX 1.6 adds cryptographic asset support (CBOM) | [CycloneDX release notes](https://cyclonedx.org/news/cyclonedx-v1.6-released/). Field mapping recorded in `docs/decisions/0005-cbom-mapping.md` |
| 11 | Program ids in v0 transactions | The runtime rejects program ids that come from address lookup tables, so a program id is always a static account key | `solana-message` 6.0.0, `versions/v0/mod.rs`, `sanitize`: "reject program ids loaded from lookup tables so that static analysis on program instructions can be performed". Read 14 Dec 2026 |
| 12 | Curve syscall names | `sol_curve_validate_point`, `sol_curve_group_op`, `sol_curve_multiscalar_mul`, `sol_curve_decompress`, `sol_curve_pairing_map` | `solana-define-syscall` 5.4.0 source. Read 14 Dec 2026 |

## Facts learned from real mainnet data (slot about 480,507,900)

| Fact | Evidence (fixture in `fixtures/mainnet/2026-12-12/`) |
| --- | --- |
| Jupiter v6 program is upgradeable; its upgrade authority is `CvQZZ23qYDWF2RUpxYJ8y9K4skmuvYEEjH7fK58jtipQ` | `jupiter_programdata_header_base64.json` |
| That authority is owned by the System Program, has no data, and is **off the Ed25519 curve** (a program-derived address). It has no private key. Its security depends on whichever program can sign for it | `jupiter_upgrade_authority_owner.json` plus an `is_on_curve` check in a spike |
| USDC mint authority and freeze authority are **SPL Token multisig accounts** (355 bytes), threshold 2 of 4 signers, all signers on-curve Ed25519 keys | `usdc_mint_authority_base64.json`, `usdc_freeze_authority_base64.json` |
| PYUSD (Token-2022) mint is 866 bytes with extension data; one key holds many extension authorities (close, permanent delegate, transfer fee, confidential transfer, transfer hook, metadata pointer) | `pyusd_token2022_mint_*.json` |

## Known limits of this research

- `solana.com` documentation pages returned HTTP 429 to the fetch tool. SIMD documents on GitHub and the Solana docs search snippets were used instead.
- The Anza blog is a primary source for the registry. The Solana Foundation announcement was not fetched directly.
- `ml-dsa` (RustCrypto) states it has never been independently audited. `libcrux-ml-dsa` is used as an independent cross-check, not as proof of correctness.
