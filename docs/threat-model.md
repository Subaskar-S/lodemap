# Threat model

Lodemap is a read-only analysis tool. This page lists what could go wrong, what the code does about it, and what it does not defend against.

## What is protected

- **Keys.** No code path reads, requests, stores or logs a private key, seed phrase or keypair file. There is no signing and no transaction sending. The RPC layer exposes only `getSlot`, `getAccountInfo`, `getTokenAccountsByOwner`, `getSignaturesForAddress` and `getTransaction`.
- **The user's RPC credentials.** An RPC URL may contain an API key. It is read from `--rpc` or `LODEMAP_RPC_URL`, never printed, never written to a report, and never recorded in fixtures (the fixture meta stores only the endpoint class). The GitHub Action masks it.
- **The reader of a report.** Reports must not mislead. Every result is labelled `observed` or `heuristic`. Heuristics are never called confirmation. Every report lists its limitations.

## Trust boundaries

| Input | Trust | Handling |
| --- | --- | --- |
| RPC responses | Untrusted | Parsed into types. Size limit 4 MiB per response. Account layouts are checked with length and tag checks, covered by truncation tests, property tests and a fuzz target. Malformed data is an error, not a guess |
| Addresses and list files | Untrusted | Parsed as 32-byte base58. List file limit 1 MiB and 1,000 addresses. The first bad line is named |
| Text from reports (notes, reasons) | Untrusted when rendered | Escaped for Markdown and HTML. HTML has no scripts, links or external requests. Tests use hostile strings |
| `--sarif-artifact` path | Untrusted | Relative path only. `..`, backslashes, schemes, `?` and `#` are rejected |
| Recorded fixtures | Trusted as test data | Recorded by the tool, never edited. Replays are labelled in the report |
| Action inputs | Untrusted | Passed to the script through environment variables, never interpolated into shell code |

## Threats

| Threat | What happens | Mitigation | Left over |
| --- | --- | --- | --- |
| A hostile or faulty RPC endpoint returns false data | A report shows false authorities | Typed parsing rejects malformed data. Every finding shows its slot and account so it can be re-checked | A well-formed lie cannot be detected. Use an endpoint you trust. The report does not name the endpoint |
| A response is huge or never ends | Memory or time exhaustion | Response size limit, per-call timeout, retries capped at 4, total time budget for the signature scan | A slow endpoint makes a scan slow |
| Rate limiting by a public endpoint | Scans fail or slow down | One shared rate limiter, backoff with jitter, `Retry-After` honoured. A failed optional check becomes a limitation | Heavy use needs a private endpoint |
| A crafted account breaks a decoder | Panic or wrong classification | No `unwrap`, indexing or unchecked arithmetic in non-test code (lints deny them). Decoders are fuzzed | The fuzz run so far was a short smoke run |
| A heuristic is read as proof | Wrong decision | Basis label on every result, wording that says what a match does not show, no effect on scores | A reader can still ignore the label |
| A score is read as a prediction | Wrong decision | Methodology and report text say scores rank authorities for review and that no quantum computer is known to break Ed25519 today | Same |
| Naming a third party | Reputational harm | Public results are aggregate. Fixtures hold public chain data only and no result names or judges an owner | Maintainers must keep to this when publishing |
| Supply chain | A dependency is compromised | `Cargo.lock` committed and `--locked`, `cargo deny` and `cargo audit` in CI, GitHub Actions pinned by commit SHA, no custom cryptography | `cargo audit` reports one unmaintained-crate warning (RUSTSEC-2026-0173, `proc-macro-error2`), reached only through the `libcrux-ml-dsa` test dependency |
| A malicious workflow change uses the action token | Code scanning noise or abuse | The action asks only for `security-events: write` when uploading, and `contents: read` otherwise | Callers decide their own permissions |

## Not defended against

- A compromised machine that runs the tool.
- Correct but incomplete data: Lodemap reports what it can see and lists what it cannot.
- The meaning of the PQ Key Registry. Its specification is not final, and Lodemap claims no compatibility with it.
