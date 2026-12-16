# GitHub Action

Scans a list of addresses on a schedule or on demand and uploads the result to code scanning as SARIF.

```yaml
name: Lodemap
on:
  workflow_dispatch:
  schedule:
    - cron: "17 5 * * 1"
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: Subaskar-S/lodemap@<commit SHA>
        with:
          addresses-file: lodemap-addresses.txt
          fail-on: "70"
          rpc-url: ${{ secrets.LODEMAP_RPC_URL }}
```

Pin the action to a commit SHA. `.github/workflows/lodemap-example.yml` runs it by hand against `examples/addresses.txt`.

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `addresses-file` | required | Repository-relative file, one address per line, `#` comments |
| `cluster` | `mainnet-beta` | `mainnet-beta` or `devnet` |
| `rpc-url` | empty | Private endpoint from a secret. Empty uses the public endpoint, which rate limits |
| `fail-on` | empty | Fail the job when a finding scores at least this (1 to 100). Empty never fails on a score |
| `sample` | `20` | Transactions sampled per program (1 to 100) |
| `concurrency` | `4` | Addresses scanned at once (1 to 16) |
| `signature-scan` | `true` | `false` skips the signature-dependency checks |
| `upload-sarif` | `true` | Upload to code scanning |

Outputs: `exit-code` (0 ok, 1 a finding reached `fail-on`, 2 error) and `sarif-file`.

## How it works

1. Builds `lodemap` from the action's own source with the pinned toolchain (`cargo install --locked`). The first run takes several minutes. No binary release exists yet.
2. Runs `lodemap scan --list ... --format sarif --sarif-artifact <addresses-file>` through `action/run.sh`. Code scanning shows a result only when it has a physical location in the repository, so every result points at the address list (checked against GitHub's SARIF documentation on 14 Dec 2026).
3. Uploads the SARIF with `github/codeql-action/upload-sarif` (pinned by SHA), even when `fail-on` fails the job.
4. Fails the job with the scan's exit code if it was not 0.

## Notes

- Results appear in the repository's security tab. Results about addresses you do not control are visible to everyone who can read that tab. Do not publish results about third-party projects without a disclosure process.
- The action ran on GitHub once, on 16 December 2026 (manual run of `lodemap-example.yml`, public RPC endpoint): it built from source, scanned `examples/addresses.txt` and uploaded SARIF to code scanning. The first attempt the same day failed because an unset `rpc-url` reached the CLI as an empty string. That is fixed and covered by `action/run.test.sh`.
- Uploaded results appear as open alerts in the repository's security tab. Delete the analysis if the addresses are not yours to publish.
