# Fixtures

Real responses recorded from Solana mainnet-beta JSON-RPC. Tests replay them offline.

## Rules

- Fixtures are recorded, never hand-edited. Each file holds `meta`, `request` and `response`.
- Every directory is dated and its README states the source and slot range.
- A fixture is never presented in a product as live data.
- Live-network tests are opt-in and never gate CI.

## `mainnet/2026-12-12/`

Recorded on 12 Dec 2026 from `https://api.mainnet-beta.solana.com` at `finalized` commitment, slots 480,507,917 to 480,507,939, by a one-off Phase 0 script. Phase 3 replaces the script with `lodemap fixtures record`.

| File | Account | Why it matters |
| --- | --- | --- |
| `get_slot_finalized.json` | n/a | Slot reference |
| `jupiter_program_*.json` | Jupiter v6 program `JUP6Lkb...aV4` | Upgradeable program account, points to programdata |
| `jupiter_programdata_header_base64.json` | Programdata `4Ec7Zx...ipQT`, first 45 bytes | Upgrade authority layout |
| `jupiter_upgrade_authority_owner.json` | `CvQZZ23q...ipQ` | System-owned, off-curve (PDA) authority |
| `usdc_mint_*.json` | USDC mint `EPjFWdd5...Dt1v` | Classic SPL Token mint |
| `usdc_mint_authority_base64.json`, `usdc_freeze_authority_base64.json` | USDC authorities | SPL Token multisig, 2 of 4 |
| `pyusd_token2022_mint_*.json` | PYUSD mint `2b1kV6Dk...4GXo` | Token-2022 mint with many extension authorities |

## `mainnet/2026-12-13/`

Recorded on 13 Dec 2026 from `https://api.mainnet-beta.solana.com` at `finalized` commitment, slots 481,303,456 to 481,307,217, by a one-off Phase 3 script. All requests use `base64` encoding.

| File | Account | Why it matters |
| --- | --- | --- |
| `stake_account_base64.json` | `BgKUXdS2...6KFL` | Stake program account, 200 bytes, state 1 (initialized, not delegated). Staker and withdrawer are the same address. Found as the reserve of a public SPL stake pool. A delegated stake account is not covered yet |
| `squads_v4_multisig_base64.json` | `13jf4wtZ...jTau` | Squads v4 multisig, 231 bytes, threshold 2 of 3 members, time lock 0, no config authority. Found by listing program accounts with the account discriminator and taking the first account with at least 3 members. Layout length checked: 8 + 32 + 32 + 2 + 4 + 8 + 8 + 33 + 1 + 4 + 3 * 33 = 231 |
| `wallet_account_base64.json` | `5eosrve6...mGTF` | System-owned account with a SOL balance. The address is off the Ed25519 curve (a PDA). Found as a key stored in a public stake pool account |
| `wallet_token_accounts_base64.json` | same wallet | 58 SPL Token accounts of 165 bytes each |
| `wallet_token2022_accounts_base64.json` | same wallet | One Token-2022 account of 182 bytes |
| `jupiter_upgrade_authority_account_base64.json` | `CvQZZ23q...ipQ` | Full account of the Jupiter upgrade authority (the 2026-12-12 recording used an empty data slice) |
| `pyusd_mint_authority_account_base64.json` | `DRXA1H9S...ApX` | PYUSD mint authority: a Token-2022 multisig, 1 of 6 signers |
| `pyusd_extension_authority_account_base64.json` | `2apBGMsS...Jjk` | System account that holds the freeze and extension authorities of PYUSD |
| `stake_authority_account_base64.json` | `6iQKfEyh...VSS` | System account that is both staker and withdrawer of the stake fixture (off-curve) |

The wallet and the multisig are real third-party accounts. Their addresses are public chain data. No result may name or judge their owners (see `.kiro/steering/product.md`).

## `mainnet/2026-12-14/`

Recorded on 14 Dec 2026 from `https://api.mainnet-beta.solana.com` at `finalized` commitment, slots 481,387,651 to 481,387,827, by `lodemap fixtures record`. One upgradeable program (`DoVEsk76...97e`) with everything `lodemap scan` needs for it: the program account, its `ProgramData` header, the upgrade authority account, `getSignaturesForAddress` (limit 20), 20 `getTransaction` responses (`json` encoding) and one read of the program binary (456,272 bytes, `025_getAccountInfo_4QRRLV8z.json`, about 600 KB). The authority is an off-curve system account (PDA). The program was chosen because the 20 most recent transactions that involve it each contain an Ed25519 precompile instruction. It is a third-party program: no result may name or judge its owner.

## `kat/`

`acvp-keygen.json`: known-answer vectors for key generation, copied unmodified from the NIST ACVP-Server repository (`gen-val/json-files`, commit `c719d09ba78c58c8a2083f0967c23fafb2e088bc`). Contains 25 ML-DSA-44 vectors (seed to public key) and 10 SLH-DSA-SHA2-128s vectors (seeds to public key). Falcon-512 has no vectors here: FN-DSA is a draft and no final vectors exist. Ed25519 uses RFC 8032 test vector 1, written in the test source.

## `schemas/`

| File | Source | Why it matters |
|---|---|---|
| `sarif-schema-2.1.0.json` | OASIS SARIF 2.1.0 JSON schema, downloaded from `https://raw.githubusercontent.com/oasis-tcs/sarif-spec/main/sarif-2.1/schema/sarif-schema-2.1.0.json` on 14 Dec 2026, not edited | Tests validate every SARIF report against it |
