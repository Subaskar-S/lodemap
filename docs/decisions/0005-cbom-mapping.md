# 0005. CycloneDX CBOM mapping

Date: 2026-12-12. Status: accepted (mapping), pending validation in Phase 5.

## Context

Lodemap exports an inventory of keys and what they control. Security teams at large organisations already use CycloneDX for software inventories. CycloneDX 1.6 added cryptographic assets (CBOM).

## Verified against the CycloneDX 1.6 JSON schema (downloaded 12 Dec 2026)

- `component.type` includes `cryptographic-asset`.
- `cryptoProperties.assetType` is one of `algorithm`, `certificate`, `protocol`, `related-crypto-material`.
- `algorithmProperties` has `primitive` (includes `signature`, `kem`), `curve`, `parameterSetIdentifier`, `classicalSecurityLevel`, `nistQuantumSecurityLevel` (0 means no post-quantum security).
- `relatedCryptoMaterialProperties` has `type` (includes `public-key`, `private-key`), `id`, `state` (includes `active`), `algorithmRef`, `size`, `format`, `securedBy`.

## Mapping

| Lodemap concept | CycloneDX element |
| --- | --- |
| Scanned target (program, mint, wallet) | `component` of type `application` or `data` with `bom-ref` `lodemap:target:<address>` |
| Ed25519 algorithm | `component` type `cryptographic-asset`, `assetType: algorithm`, `primitive: signature`, `curve: ed25519`, `classicalSecurityLevel: 128`, `nistQuantumSecurityLevel: 0` |
| Authority key | `component` type `cryptographic-asset`, `assetType: related-crypto-material`, `type: public-key`, `state: active`, `size: 256`, `algorithmRef` to the Ed25519 asset, `name` the address |
| Authority role, class, score, basis, evidence | namespaced `properties` (`lodemap:role`, `lodemap:class`, `lodemap:score`, `lodemap:basis`, `lodemap:evidence`) |
| Target controls authority | `dependencies` entry from the target to the authority |
| SPL multisig | authority component plus dependencies to member keys; `lodemap:threshold` property |
| PQ schemes in the lab | `algorithm` assets with sizes and NIST levels, included only when the user asks |

## Decisions

- Values for `classicalSecurityLevel` and `nistQuantumSecurityLevel` are taken from published standards, not estimated. Ed25519 is reported as quantum level 0.
- Output is validated against the official 1.6 schema in tests (Phase 5).
- `lodemap:*` property names are stable and documented.
- No claim that a CBOM from Lodemap is complete for an organisation. It covers on-chain authorities only.
