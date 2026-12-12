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
|---|---|---|
| `get_slot_finalized.json` | n/a | Slot reference |
| `jupiter_program_*.json` | Jupiter v6 program `JUP6Lkb...aV4` | Upgradeable program account, points to programdata |
| `jupiter_programdata_header_base64.json` | Programdata `4Ec7Zx...ipQT`, first 45 bytes | Upgrade authority layout |
| `jupiter_upgrade_authority_owner.json` | `CvQZZ23q...ipQ` | System-owned, off-curve (PDA) authority |
| `usdc_mint_*.json` | USDC mint `EPjFWdd5...Dt1v` | Classic SPL Token mint |
| `usdc_mint_authority_base64.json`, `usdc_freeze_authority_base64.json` | USDC authorities | SPL Token multisig, 2 of 4 |
| `pyusd_token2022_mint_*.json` | PYUSD mint `2b1kV6Dk...4GXo` | Token-2022 mint with many extension authorities |

Not yet recorded: a stake account, a wallet with token holdings, and a Squads multisig. They are needed in Phase 3.
