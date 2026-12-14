# Scoring methodology, formula v0.1

Lodemap ranks authorities for review. A score is not a prediction of attack. No quantum computer is known to break Ed25519 today. The score says how much an authority can do, how directly one Ed25519 key controls it, and how much value it can reach.

## Formula

```text
score = role_weight * control_factor * value_factor / 10000^2
```

- Every factor and the score are integers in basis points (10,000 is 1.0 or 100.00).
- The division rounds down. The score is at most 10,000.
- There is no floating point, clock or randomness. The same input gives the same score on every platform.
- Each finding in a report carries its three factors and where the value factor came from, so a reviewer can recompute the score by hand.

## Role weight

One weight per authority role. The weight says how much damage a compromised key can do in that role, before control and value are considered.

| Role | Weight | Rationale |
| --- | --- | --- |
| `upgrade-authority` | 10000 | Replaces program code. Can redirect every user of the program. |
| `mint-authority` | 9000 | Creates new supply. Can dilute every holder. |
| `withdrawer` | 8000 | Moves the funds out of a stake account. |
| `wallet-key` | 8000 | Controls the SOL and the token accounts of a wallet. |
| `token-owner` | 6000 | Moves the tokens of one token account. Narrower than a wallet key. |
| `freeze-authority` | 5000 | Blocks token accounts but cannot take funds. |
| `staker` | 5000 | Changes the delegation of a stake account but cannot withdraw. |
| `extension-authority` | 5000 | Holds a Token-2022 extension authority. The power depends on the extension, which this version does not weigh, so it gets a middle weight. |
| `multisig-signer` | 4000 | One signer of a multisig that was scanned directly. One signer alone cannot act when the threshold is above 1. |

These weights are judgement calls, not measurements. They are fixed in one table in code (`crates/lodemap-core/src/score/factors.rs`). A test fails if this table and the code disagree. Changing a weight needs a new formula version.

## Control factor

How directly one Ed25519 key controls the authority.

| Control | Factor | Rationale |
| --- | --- | --- |
| Direct key | 10000 | One key controls it. |
| SPL multisig | 10000 minus reduction | See below. Still Ed25519. |
| PDA, controller not identified | 4000 | No private key exists. Control passes to a program and its signers, which this scan did not identify. Never treated as safe (ADR 0003). |
| PDA, controller identified | 3000 | Not produced by any scanner yet. |
| Program | 4000 | Executable account. Control passes to the keys that control the program. |
| Unknown | 5000 | Not classified. Scored conservatively, never treated as safe. |
| Immutable | 0 | No one can use the authority. |

**Multisig reduction.** The reduction is 1500 for each independent signer that the threshold requires beyond the first, with a maximum of 4000. Only signers that are on-curve Ed25519 keys count as independent. The number of required signers used is the smaller of the threshold and the count of such signers.

A multisig of Ed25519 keys is still Ed25519. The reduction models the operational risk of several keys being compromised together. It is not quantum immunity, and every report that contains a multisig says so.

**Not modelled.** Timelocks are not detected, so no timelock reduction is applied. Key age and activity are not read.

## Value factor

Roles that do not depend on a balance get a fixed factor of 10000 and `value_input` is `not-applicable`. These are the upgrade, mint, freeze, extension and multisig-signer roles. Their scores do not include the value held by the program or token, because this version does not measure it. The report says so.

Value-bound roles (`wallet-key`, `withdrawer`, `staker`, `token-owner`) use the SOL balance that was read, in whole SOL:

| Balance | Factor |
| --- | --- |
| under 1 SOL | 2500 |
| 1 SOL or more | 4000 |
| 10 SOL or more | 5500 |
| 100 SOL or more | 7000 |
| 1,000 SOL or more | 8500 |
| 10,000 SOL or more | 10000 |

- The factor never decreases as the balance grows, and it stops growing at 10,000 SOL.
- Any token balance above zero raises the factor to at least 5000. Tokens are not priced, so their amount is not converted.
- When no balance was read, the factor is 5000 and `value_input` is `unavailable`.
- No USD value is shown anywhere. Prices are not read.

## Finding identifiers

`LODE-<AREA>-<NNN>`. The area comes from the role (`UPG`, `MINT`, `FRZ`, `STK`, `WDR`, `OWN`, `EXT`, `WLT`, `SIG`). The number counts per area in the order the scanner returned the authorities, which is fixed. Findings are sorted by score (highest first), then by identifier.

## Basis

All findings in this version are `observed`: they come from account data and the curve check. Findings inferred from sampled transactions or program binaries will be `heuristic` and are not part of this version.

## Signature dependencies

Signature-dependency results (`docs/signature-dependencies.md`) are not part of any score. A heuristic result never raises or lowers a score.

## Migration plan

One plan step for each finding with a score above zero, highest first. The text describes the PQ Key Registry only as Anza has publicly described it: it maps an Ed25519 key to PQ keys derived from the same seed, using a 32-byte commitment authorised by the current Ed25519 signature. Source: Anza, "Solana's post-quantum path in the AI era", 3 December 2026. The specification is not final. Lodemap does not claim compatibility with the registry and does not build registry transactions.

## Limitations

Every report lists what it could not see. The list is built from the scanner's own limitations plus gaps that apply to the findings present (for example unresolved PDAs, unread token decimals, undetected timelocks).
