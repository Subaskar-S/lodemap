# Architecture

Lodemap reads public Solana data, finds the authorities that control value or code, scores them, and writes a report. It signs nothing and sends nothing.

```mermaid
flowchart LR
    CLI[lodemap-cli] --> SCAN
    subgraph core[lodemap-core]
        SCAN[scan: resolve, classify, scanners, sigdep] --> ANALYZE[analyze: score, plan, limitations]
        RPC[rpc: RpcClient over a Transport] --> SCAN
    end
    NET[(Solana JSON-RPC over https)] --> RPC
    FIX[(recorded fixtures)] --> RPC
    ANALYZE --> MODEL[model: Report]
    MODEL --> REPORT[lodemap-report: JSON, Markdown, HTML, SARIF]
    CLI --> REPORT
    CLI --> PQ[lodemap-pq: sizes, fit, bench]
    MODEL --> SCHEMA[JSON Schema] --> TS[TypeScript types in web/]
```

## Crates

| Crate | Role |
| --- | --- |
| `lodemap-core` | Domain model, RPC layer, scanners, scoring, plan, limitations. No printing, no files. |
| `lodemap-pq` | Real keygen, sign and verify for Ed25519, ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512 (draft). Signature sizes and the transaction-fit analyzer. Independent of the scanners. |
| `lodemap-report` | Pure renderers from `Report` to JSON, Markdown, HTML and SARIF. |
| `lodemap-cli` | The `lodemap` binary. The only crate that prints, reads files or starts a runtime. |
| `web/` | Next.js skeleton. Its types are generated from the report schema. |

## Data flow of `lodemap scan`

1. **Resolve.** `getAccountInfo` on the address. The owner and layout decide the target kind (program, mint, stake account, multisig, wallet, unknown). Unknown stays unknown.
2. **Scan.** The scanner for that kind reads the accounts it needs and returns authorities. Each authority is classified (direct key, SPL multisig, PDA, program, immutable, unknown) with the curve check and the owner of its account (ADR 0003). Every authority carries its evidence: RPC method, account, slot, note.
3. **Signature dependencies.** For programs only: a bounded transaction sample and a byte search of the binary (ADR 0007).
4. **Analyze.** Findings with stable ids, integer scores with their factors (ADR 0006), an ordered plan, and limitations.
5. **Render.** One format per run.

## Design rules that shape the code

- **Parse, then use.** RPC JSON becomes typed values at the edge (`rpc::client`). Scanners and scoring see only typed values.
- **Traits at the edges.** `Transport` (HTTP, recorded fixtures, recording) and `RpcClient` can be replaced in tests. There is no global state and no clock in scoring.
- **Deterministic.** Scores are integers. Outputs are sorted. The same input gives the same bytes.
- **Contract first.** Rust types produce the JSON Schema. A test fails if the committed schema drifts. The TypeScript types are generated and checked in CI.
- **Fail loudly.** Every error is a typed value with a message that says what to do. A check that cannot run becomes a limitation in the report, never a silent gap.
- **Bounded.** Every network call has a timeout, retries with backoff and jitter, a response size limit and a shared rate limit. Lists, samples and binary reads have hard caps.

## Offline replay

`lodemap fixtures record` saves real RPC exchanges. `lodemap scan --fixtures DIR` replays them through the same code path. Replays say so in the report. Tests and the demo (`scripts/demo.sh`) use them, so no test needs the network.
