# 0003. Authority classification and first multisig layout

Date: 2026-12-12. Status: accepted.

## Context

Early design said an off-curve (PDA) authority has "no private key" and could be treated as low risk. Real data from 12 Dec 2026 shows this is incomplete.

## Evidence

- Jupiter v6 upgrade authority `CvQZZ23q...ipQ` is owned by the System Program, has no data, and is off-curve (PDA). Nothing in the account reveals which program can sign for it.
- USDC mint authority and freeze authority are SPL Token multisig accounts, 2 of 4, with on-curve Ed25519 signers.

## Decision

Classify every authority as one of:

| Class | How detected | Meaning |
| --- | --- | --- |
| `DirectKey` | Address is on-curve and the account is absent, system-owned with no data | Controlled by one Ed25519 private key |
| `SplMultisig` | Account owned by Token or Token-2022 program with the 355-byte multisig layout | m-of-n Ed25519 signers; signers listed |
| `Pda` | Address is off-curve | No private key exists. Control passes to whichever program can sign for it. **Risk is indirect and unresolved** unless the controlling program is identified |
| `Program` | Account is executable | Code-controlled |
| `Immutable` | Authority option is `None` | No one can use this authority |
| `Unknown` | Anything else | Reported as unknown, never guessed |

Scoring rules:

- A PDA is **not** treated as quantum-safe. It is reported as "indirect: depends on the controlling program and its signers", scored below a direct key but above zero, with an explicit "unresolved" flag.
- Resolution of PDA controllers (for example Squads vaults) is a later enhancement. Until then it stays `unresolved`.
- First multisig layout: **SPL Token multisig** (verified on real USDC accounts). Squads and others come later.

## Consequences

- Requirement R2.5 and the scoring text in `design.md` are updated to match.
- Reports must show "unresolved" prominently rather than hiding it.
