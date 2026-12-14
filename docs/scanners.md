# Scanners

`lodemap_core::scan::scan` resolves an address to a kind of account, runs the matching scanner and returns authorities with evidence. Scanners only read. They never accept keys and never send transactions.

## Target resolution

The resolver reads the account once (`getAccountInfo`, base64, finalized) and decides the kind from the owner program and the data layout. Anything else is `unknown` with the reason, never a guess. A missing account is an error that names the cluster and the address.

| Kind | Rule |
| --- | --- |
| `upgradeable-program` | Owned by the upgradeable loader, executable, 36-byte state with tag 2 |
| `multisig` | Owned by Token or Token-2022, 355 bytes |
| `token-mint` | Owned by Token or Token-2022, decodes as a mint (82 bytes, or Token-2022 with extensions) |
| `stake-account` | Owned by the Stake program, 200 bytes, state initialised or delegated |
| `system-wallet` | Owned by the System Program, no data |

## Authorities per kind

| Kind | Authorities reported | Extra requests |
| --- | --- | --- |
| Program | Upgrade authority from the `ProgramData` header (first 45 bytes), or immutable | `getAccountInfo` of `ProgramData` with a data slice |
| Mint | Mint authority, freeze authority, Token-2022 extension authorities that are set | One `getAccountInfo` per distinct authority address |
| Stake | Staker, withdrawer, and the account balance | One per distinct authority address |
| Multisig | One `multisig-signer` per signer | None |
| Wallet | The wallet key, SOL balance, token balances summed per mint | `getTokenAccountsByOwner` for Token and Token-2022 |

Every authority has at least one evidence entry: RPC method, account, slot and a note. An authority that is looked up has a second entry for that lookup.

## Classification (ADR 0003)

Applied to each authority address from its account:

1. Executable account: `program`.
2. System-owned with no data, or no account: `direct-key` if the address is on the Ed25519 curve, otherwise `pda` with `unresolved: true`.
3. Owned by Token or Token-2022 with the 355-byte multisig layout: `spl-multisig`, with each signer classified by the curve check only.
4. Authority option unset: `immutable`.
5. Anything else: `unknown` with the owner and size.

A PDA is never treated as safe. Signers of a multisig are not fetched, so a signer that is a program or a token multisig would still show as `direct-key` or `pda` by the curve check; every scan states this.

## Token-2022 extensions

Type numbers and layouts for these extensions were checked against the recorded PYUSD mint: 1 transfer fee config (two authorities), 3 mint close authority, 4 confidential transfer mint, 12 permanent delegate, 14 transfer hook, 16 confidential transfer fee config, 18 metadata pointer, 19 token metadata. Any other extension type is listed in the scan limitations and its authorities are not read.

## Known limits

- Token decimals are not read; token amounts are raw units (`decimals` is `null`).
- No price source is used. USD value is unavailable.
- Stake lockup custodians are not reported.
- Squads multisigs are recorded as a fixture but not scanned yet.
- Large accounts and very large token lists are refused when the response is over 4 MiB (`TooLarge`).
- The wallet fixture is an off-curve (PDA) system account, so the on-curve wallet path is covered by a canned-response test only.

## Testing

- Scanners run offline against recorded fixtures (`fixtures/mainnet/`). Expected token totals were computed independently with a Python decoder.
- Decoders are covered by truncation tests, property tests on random and mutated bytes, and a `cargo fuzz` target: `cd crates/lodemap-core && cargo +nightly fuzz run decoders`. The target ran 967,134 inputs in 60 seconds on 13 Dec 2026 without a crash. That is a smoke run, not a fuzzing campaign.
- `lodemap fixtures record <ADDRESS> --out DIR` scans a live address and saves the RPC responses it needed.
