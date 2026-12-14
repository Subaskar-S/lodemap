# 0005. CycloneDX CBOM mapping

Date: 2026-12-12. Status: accepted and implemented (14 Dec 2026). The implementation differs from the first mapping table in the points listed under Implementation notes.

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

## Implementation notes (14 Dec 2026)

- A finding is a `data` component (`bom-ref` `lodemap:finding:<target>:<finding id>`) and carries the `lodemap:*` properties. The first mapping put them on the key component, but one key can hold many authorities (one Token-2022 mint has 11 authorities behind 1 key), so properties on the key would lose which role, score and evidence belong together. Finding ids repeat across reports, so the target address is part of the reference.
- Only on-curve Ed25519 keys become `cryptographic-asset` key components, once per distinct address: class `direct-key`, and direct-key members of an SPL multisig. A program-derived address, a program, an immutable authority or an unknown authority is not an Ed25519 key and is reported as a finding only.
- Dependencies: target to findings, finding to the key assets it involves.
- Extra property names: `lodemap:authority`, `lodemap:control`, `lodemap:score-basis-points`, `lodemap:factors`, `lodemap:formula-version`, `lodemap:value`, `lodemap:target-kind`, `lodemap:cluster`, `lodemap:slot`.
- No `serialNumber` and no `metadata.timestamp`, so output is reproducible. Not yet included: PQ lab algorithms.
- The official schema files (`bom-1.6`, `spdx`, `jsf-0.82`) are committed under `fixtures/schemas/` and tests validate against them.
