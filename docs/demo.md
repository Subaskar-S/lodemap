# Demo

`scripts/demo.sh` shows Lodemap end to end from recorded mainnet responses. It needs no network, no key and no RPC account.

## Run it

Needs the pinned Rust toolchain (`rust-toolchain.toml`; `rustup` installs it on first use).

```text
git clone https://github.com/Subaskar-S/lodemap
cd lodemap
scripts/demo.sh
```

The first run compiles the workspace. Later runs take seconds.

## What it shows

1. `lodemap pq sizes`: key and signature sizes measured from real keys for Ed25519, ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft).
2. `lodemap pq fit --example sol-transfer`: whether each scheme fits a simple transfer in the legacy, v0 and v1 formats, under three labelled modelling assumptions. These are models. No public wire format for PQ signatures exists.
3. `lodemap scan` of a token mint (recorded 12 Dec 2026): its mint and freeze authorities are SPL multisigs. Each finding shows its score, the three factors behind it, its evidence (RPC method, account, slot) and a migration plan step. `--fail-on 90` does not trigger, so the exit code is 0.
4. `lodemap scan` of an upgradeable program (recorded 14 Dec 2026): the upgrade authority is a PDA, scored below a direct key and flagged unresolved. Two signature-dependency results appear: an observed sample of transactions and a heuristic binary search, each labelled.
5. The same scan as SARIF.

Every report from this demo begins its limitations with "Offline replay", because a recording is never live data.

## Scan live

Drop the `--fixtures` flags:

```text
cargo run -p lodemap-cli -- scan <ADDRESS>
```

Live scans use the public mainnet-beta endpoint unless `LODEMAP_RPC_URL` is set. That endpoint rate limits heavy use.

## Record your own fixtures

```text
cargo run -p lodemap-cli -- fixtures record <ADDRESS> --out fixtures/mainnet/<DATE>
```
