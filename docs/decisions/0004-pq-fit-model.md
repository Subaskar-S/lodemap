# 0004. Post-quantum transaction fit model

Date: 2026-12-12. Status: accepted.

## Context

SIMD-0385 defines the v1 wire format with 64-byte Ed25519 signatures and 32-byte addresses. No public specification says how a PQ signature or public key would be carried. A simple byte-swap model is common: replace the signature and public key in an existing transaction.

## Decision

The fit analyzer reports results under named **modelling assumptions** and says so in every output:

| Model | Per required signer, replace | With |
| --- | --- | --- |
| A. Signature only | 64-byte signature | PQ signature |
| B. Signature and key replace address | 64-byte signature and 32-byte address | PQ signature and PQ public key |
| C. Signature and key in addition | 64-byte signature | PQ signature, plus the PQ public key carried alongside, address unchanged |

- Sizes of legacy and v0 come from the SDK. v1 size is computed from the SIMD-0385 layout.
- Output states: "These are models, not a Solana specification."
- The tool never says a PQ transaction "is valid on Solana".

## Consequences

- The result is a range, not a single number, which is honest while the format is unspecified.
- Model B matches the simple byte-swap model, which gives an easy cross-check.
