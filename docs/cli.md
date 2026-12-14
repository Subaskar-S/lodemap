# `lodemap scan` and reports

## Usage

```text
lodemap scan <ADDRESS> [--cluster mainnet-beta|devnet] [--rpc URL] [--format json|md|html|sarif|cbom]
                       [--out FILE] [--fail-on 1-100] [--sample 1-100] [--no-signature-scan]
lodemap scan --list addresses.txt [--concurrency 1-16] [...]
```

- Read-only. The scan sends `getAccountInfo`, `getTokenAccountsByOwner`, `getSlot`, `getSignaturesForAddress` and `getTransaction` requests only. No key is read or requested.
- `--rpc` (or the `LODEMAP_RPC_URL` environment variable) sets the endpoint. It must start with `https://`. The default is the public endpoint of the cluster, which rate limits heavy use.
- The default format is `md`. JSON is the machine format and carries `schema_version`.
- `--out FILE` writes the report to a file. Without it the report goes to standard output.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Scan finished. No finding reached `--fail-on`, or `--fail-on` was not set. |
| 1 | At least one finding scored at least `--fail-on`. |
| 2 | Error: invalid input, unreadable list, nothing could be scanned, or at least one address in a list failed. |

`--fail-on` uses the display scale (1 to 100). `--fail-on 70` fails on a score of 70.0 or more. An error (code 2) takes precedence over code 1.

## Lists and concurrency

- `--list FILE`: one address per line. Blank lines and lines starting with `#` are ignored. Duplicates are dropped and the first occurrence keeps its place. Limits: 1 MiB and 1,000 addresses.
- Up to `--concurrency` addresses are scanned at once (default 4). All requests share one rate limiter, so a higher value does not raise the request rate on the endpoint.
- Reports keep the input order. If some addresses fail, the others are still written, each failure is printed to standard error, and the exit code is 2.
- In list mode JSON is always an array, even for one address.

## Formats

- **JSON**: the `Report` type, described by `docs/schema/report.schema.json`.
- **Markdown**: for pull requests and issues. One section per address.
- **HTML**: one static file with inline CSS. No JavaScript, no links, no external requests. Text from reports is escaped.
- **SARIF 2.1.0**: one run for all addresses. Each authority role is a rule (`LODE-UPG`, `LODE-MINT`, ...). Each finding is a result with the finding id, score, basis and evidence in `properties`. Tests validate the output against the official SARIF schema.

- **CBOM** (`--format cbom`): one CycloneDX 1.6 JSON document for all addresses (ADR 0005). Each distinct on-curve Ed25519 key is a `cryptographic-asset` that points to one Ed25519 algorithm asset (quantum security level 0, classical level 128, both from the standards). Each finding is a `data` component with `lodemap:*` properties (role, class, basis, score, factors, evidence) that depends on the key assets it involves. Program-derived addresses, programs and unset authorities are findings only, because they are not Ed25519 keys. No timestamp and no serial number, so the same scan gives the same bytes. The output is validated against the official 1.6 schema in tests. It covers on-chain authorities only and is not an inventory of an organisation.

SARIF result levels follow the score: 70.0 or more is `error`, 40.0 or more is `warning`, above 0 is `note`, and 0 is `none`.

An address on chain is not a file, so a result has a logical location (the authority address). GitHub code scanning shows a result only if it has a `physicalLocation` (GitHub's SARIF documentation, checked 14 Dec 2026), so `--sarif-artifact PATH` gives every result a physical location at that repository-relative file, for example the address list. Only a relative path without `..`, backslashes, a scheme, `?` or `#` is accepted. The GitHub Action sets it for you (`docs/github-action.md`).

## Signature dependencies

For an upgradeable program the scan also samples recent transactions and searches the program binary (`docs/signature-dependencies.md`). `--sample N` sets the number of transactions (1 to 100, default 20). `--no-signature-scan` skips both checks. These results are not scored and do not affect `--fail-on`.

## Offline replay

`--fixtures DIR` (repeatable) reads recorded RPC responses instead of a live endpoint. It is for tests and demos. Every report made this way begins its limitations with "Offline replay: this report was built from recorded RPC responses ...", because a recording is never live data. `--fixtures` cannot be combined with `--rpc`.

## What a report contains

Target, cluster, slot, tool version, formula version and schema version. One finding per authority with its factors, evidence (RPC method, account, slot, note) and basis. An ordered migration plan. A limitations list. Method: `docs/methodology.md`.

## PQ lab export

`lodemap pq lab` prints one JSON document with everything the PQ lab page shows: measured sizes next to the standards, fit tables for the built-in templates, and optional timings.

```text
lodemap pq lab [--bench-iterations N] [--out FILE]
```

- Without `--bench-iterations` the document has no timings (`bench` is `null`).
- With it, each operation runs N times (1 to 1000) and the document records the median, fastest and slowest run, the machine, the build profile and the library versions. Use a release build: a debug build is marked `debug` and the web app warns that its timings are not representative.
- The document follows `docs/schema/pq-lab.schema.json`, generated from the Rust types. A test fails if the committed schema is out of date. Regenerate it with `LODEMAP_UPDATE_SCHEMA=1 cargo test -p lodemap-pq --test lab_contract`.
- The web app reads a recorded copy, `web/fixtures/pq-lab.json`, made with `cargo run --release -p lodemap-cli -- pq lab --bench-iterations 20 --out web/fixtures/pq-lab.json`.
