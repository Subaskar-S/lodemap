# Web fixtures

Recorded data the web app shows. Nothing here is written by hand and nothing is fetched live.

## Reports

Each `*.report.json` file is the output of `lodemap scan <address> --fixtures <dirs> --format json`
replayed offline from recorded mainnet-beta responses in `fixtures/mainnet/`.

| File                              | Address                                        | Recorded fixtures          |
| --------------------------------- | ---------------------------------------------- | -------------------------- |
| `token-mint-multisig.report.json` | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | `2026-12-12`, `2026-12-13` |
| `token-2022-mint.report.json`     | `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` | `2026-12-12`, `2026-12-13` |
| `upgradeable-program.report.json` | `DoVEsk76QybCEHQGzkvYPWLQu9gzNoZZZt3TPiL597e`  | `2026-12-14`               |
| `stake-account.report.json`       | `BgKUXdS29YcHCFrPm5M8oLHiTzZaMDjsebggjoaQ6KFL` | `2026-12-13`               |
| `wallet.report.json`              | `5eosrve6LktMZgVNszYzebgmmC7BjLK8NoWyRQtcmGTF` | `2026-12-13`               |

Regenerate one, for example:

```text
cargo run --quiet -p lodemap-cli -- scan 2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo \
  --fixtures fixtures/mainnet/2026-12-12 --fixtures fixtures/mainnet/2026-12-13 \
  --format json --out web/fixtures/token-2022-mint.report.json
```

The site describes these accounts by address and facts only. Do not add a named third-party
project with an alarming result without a disclosure process.

## PQ lab

`pq-lab.json` is the output of the command below, run on 14 Dec 2026 on the machine named inside
the file (a release build, 20 runs per operation). Timings depend on that machine.

```text
cargo run --release -p lodemap-cli -- pq lab --bench-iterations 20 --out web/fixtures/pq-lab.json
```
