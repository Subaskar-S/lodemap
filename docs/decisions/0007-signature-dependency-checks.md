# 0007. Signature-dependency checks

Date: 2026-12-14. Status: accepted.

## Context

Requirement R3 asks for a bounded sample of recent transactions that use the Ed25519 precompile (observed) and a binary check for signature-related references (heuristic). Real data from 14 Dec 2026 shaped the design.

## Evidence

- The precompile id and data layout are verified in `docs/sources.md`. Program ids cannot come from lookup tables (row 11).
- Two programs whose transactions contain the precompile were downloaded. Neither binary contains the text `ed25519`, `curve25519` or `sol_curve_`, and neither contains the 32 bytes of the precompile id. Both contain the 32 bytes of the Instructions sysvar id once. The Jupiter v6 binary has none of these.
- The `ProgramData` account of one program was 10 MiB because of zero padding, while its binary was 1.3 MB.
- A transaction that contains the precompile does not show that the program in the same transaction uses it.

## Decision

- Observed result: count co-occurrence in a sample, with example signatures and the slot range. The summary says it does not show that the program uses the result and that a sample cannot show absence.
- Heuristic result: five byte patterns, counted. The summary says a match is not confirmation and no match is not absence. Patterns that real programs do not contain (the precompile id) stay in the list because other programs may contain them.
- Not scored. Neither result changes a finding score, so no heuristic can raise or lower a score.
- Default on for programs, with a 30 s budget, 20 transactions and a 10 MiB binary cap. `--no-signature-scan` turns it off. Failures become limitations and never fail the scan.
- The report gains `signature_dependencies`. The schema version stays `0.1.0` because nothing is released.

## Alternatives

- Searching syscall hashes (murmur3 of the syscall name) to catch binaries that call syscalls by number: more coverage, more false positives, more code. Deferred.
- Parsing the ELF symbol tables: stronger than a byte search, but a new parser for untrusted input. Deferred.
- Counting a program as dependent when its transactions contain the precompile: rejected, it would present co-occurrence as confirmation.

## Consequences

- The binary check will often find little. The report says so instead of implying safety.
- A scan of a program makes up to about 25 more RPC calls. Public endpoints may rate limit them. The result is then a limitation.
