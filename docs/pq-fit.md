# Transaction-fit analysis

`lodemap pq fit` answers one question: how many bytes would a transaction have if its Ed25519 signatures were replaced by a post-quantum scheme, and is that under the size limit?

These are **models, not a Solana specification**. No public wire format exists for post-quantum signatures or keys (see `docs/sources.md` item 2 and ADR 0004). A result never means a transaction "is valid on Solana".

## Input

A template holds counts only. It contains no real accounts, keys or data.

```json
{
  "name": "sol-transfer",
  "signers": 1,
  "addresses": 3,
  "instructions": [{ "accounts": 2, "data_bytes": 12 }],
  "lookups": [],
  "config_bits": 0
}
```

- `signers`: required signatures, at least 1.
- `addresses`: static addresses, including signers and programs, at most 256.
- `lookups`: v0 address table lookups (`writable`, `readonly` index counts). Used by v0 only.
- `config_bits`: set bits of the v1 configuration mask, 4 bytes each, at most 32. Used by v1 only.

The built-in examples (`sol-transfer`, `spl-token-transfer`, `two-instructions`, `three-signers`) are illustrative shapes, not recorded transactions.

## Sizes with Ed25519 (the real formats)

Let `S` be signers, `A` addresses, and for each instruction `a` account indexes and `d` data bytes. `sv(n)` is the length of a Solana compact-u16: 1 byte below 128, 2 below 16,384, else 3.

| Format | Bytes |
| --- | --- |
| Legacy | `sv(S) + 64*S` + `3 + sv(A) + 32*A + 32 + sv(count)` + per instruction `1 + sv(a) + a + sv(d) + d` |
| v0 | Legacy + `1` (version prefix) + `sv(lookups)` + per lookup `32 + sv(w) + w + sv(r) + r` |
| v1 (SIMD-0385) | `1 + 3 + 4 + 32 + 1 + 1` + `32*A` + `4*config_bits` + per instruction `4 + a + d` + `64*S` |

Legacy and v0 are checked in `crates/lodemap-pq/tests/fit_sdk.rs` against the length of a bincode-serialized `solana-transaction` for eleven templates, including the compact-u16 boundaries at 128. v1 has no SDK type, so it follows the SIMD-0385 layout and is checked against a hand-computed value (SOL transfer: 215 legacy, 217 v0, 220 v1).

Limits: 1,232 bytes for legacy and v0, 4,096 bytes for v1. v1 also allows at most 12 signatures, 64 addresses and 64 instructions. A template that breaks one of these shows `fits = NO` with a `*` and the reason, even if its size is under the limit.

## Models for a post-quantum scheme

Per required signer, with `sig` and `key` the standard sizes of the scheme:

| Model | Change per signer |
| --- | --- |
| A. Signature only | `64` becomes `sig` |
| B. Signature and key replace address | `64 + 32` becomes `sig + key` |
| C. Signature and key in addition | `64` becomes `sig + key` (address unchanged) |

Model B with Ed25519 sizes (`64 + 32`) returns the real size, which is the cross-check described in ADR 0004.

## Limits of this analysis

- Falcon-512 uses the 666-byte padded signature. FN-DSA is a draft standard and its encoding may change.
- Instruction data and account counts are inputs. A real PQ transaction may need extra instructions or accounts (for example to register a key) that a template does not include.
- Only signature and key bytes change. Verification compute cost is not modelled.
