# Limitations

What Lodemap does not do, and where its output stops being reliable. Every report repeats the limits that apply to it.

## Scope

- Reads on-chain data only. It does not see off-chain key storage, hardware wallets, custody agreements or operational controls.
- Covers these targets: upgradeable programs, Token and Token-2022 mints, stake accounts, SPL Token multisigs and system wallets. Other accounts are reported as unrecognised, never guessed.
- Squads multisigs are recorded as fixtures but not scanned.
- Signer accounts of a multisig are classified by the curve check only. Their accounts are not read.
- Programs that are not owned by the upgradeable loader are not analysed.

## Scores

- The formula is a transparent ranking, not a measurement of risk. The weights are judgement calls (`docs/methodology.md`).
- No USD value. Prices are not read. The value factor uses SOL balances only; token balances are raw units and token decimals are not read.
- Timelocks, key age and key activity are not assessed.
- A PDA authority is scored as indirect risk and flagged unresolved. Lodemap does not find the program that controls it.
- Upgrade, mint and freeze authority scores do not include the value held by the program or token.
- A multisig of Ed25519 keys is still Ed25519. The multisig reduction models simultaneous key compromise, not quantum resistance.

## Signature dependencies

- The transaction check is a sample of the most recent successful transactions. It shows co-occurrence with the Ed25519 precompile, not use of its result, and cannot show absence.
- The binary check is a byte-pattern search. A match is not confirmation. No match is not absence. Newer binaries that call syscalls by number are not covered.
- Neither result is scored.

## Post-quantum analysis

- No public wire format exists for PQ signatures or keys on Solana. The fit analyzer uses three labelled models and says so in its output. A fit result does not mean a transaction would be valid on Solana.
- Sizes are measured from real keys and signatures made with the libraries in ADR 0001. `ml-dsa` (RustCrypto) states it has not been independently audited. Falcon-512 (FN-DSA) is a draft standard.
- Lodemap claims no compatibility with the PQ Key Registry. It describes the registry only as Anza has publicly described it (see `docs/sources.md`), and that specification is not final.

## Quantum status

No quantum computer is known to break Ed25519 today. Lodemap does not claim otherwise.

## Operations

- Public RPC endpoints rate limit. A scan with the default endpoint can slow down or lose optional checks.
- The reports record the cluster and slot but not the endpoint used.
- Coverage of the Rust crates was measured once, on 14 Dec 2026, and is not a CI job yet. Coverage of the web `lib/` code is a CI gate with an 80% minimum. `markdownlint` runs in CI.
- The GitHub Action has run once on GitHub (16 December 2026, manual run, public RPC endpoint). It has not run on a schedule.
