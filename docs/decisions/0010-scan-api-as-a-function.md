# 0010. The scan API is one serverless function with a shared token

## Context

The website needs live scans (ADR 0009). `lodemap-core` and `lodemap-report` already do the work,
so the API only has to translate one HTTP request into one scan. The hosting platform can run Rust
functions, but its multi-service feature did not build the Rust service on 14 Dec 2026 (the
service was skipped without an error), so the API is deployed as its own project, separate from
the web app. A separate project is reachable from the internet.

## Decision

- `crates/lodemap-api` has a host-independent library (`handle_scan`) and one thin function,
  `api/scan.rs`. The library is tested offline against recorded responses and canned failures.
- The function answers `POST /scan` only. The web server calls it. The browser never does.
- Access: every request needs `Authorization: Bearer <token>`. The token is the server's
  `LODEMAP_API_TOKEN`, compared in constant time (`subtle`). An unset or blank token refuses every
  request (503), so a missing setting can never open the API.
- The RPC endpoint is chosen by the server from the cluster name, or from
  `LODEMAP_RPC_URL_MAINNET_BETA` and `LODEMAP_RPC_URL_DEVNET`. A request cannot choose a host.
- Limits: body up to 1,024 bytes, unknown JSON fields refused, two scans at a time per instance
  (429 with `retry-after: 3` when busy), 55 s per scan (504).

## Alternatives

- Keep the API private behind a service binding. Rejected for now: the platform does not list a
  native Rust runtime for its multi-service feature.
- Build the CLI into the web project and spawn it. Rejected: one process per scan, no typed errors.
- No token. Rejected: anyone could spend the RPC budget through a public endpoint.

## Consequences

- The token and the API address are secrets of the web server and must be set on both projects.
- The per-instance concurrency gate is not a per-visitor rate limit. A rate limit on `/scan/live`
  belongs in the platform's firewall and is still open (task 8.1).
- Requests carry addresses, which are public data. Nothing is logged by the function.
- `subtle` was added: BSD-3-Clause, widely used, last release June 2024.
