# Signature dependencies

Lodemap lists where an upgradeable program may rely on Ed25519 signature checks. Such checks are outside what an Ed25519 key registry can migrate on its own, so a reviewer wants to know where they are. The results are not scored. They show where to look.

Run with `lodemap scan <PROGRAM>`. Use `--sample N` (1 to 100, default 20) to change the sample, or `--no-signature-scan` to skip the checks.

## Check 1: Ed25519 precompile in sampled transactions (observed)

1. Ask for the `N` most recent signatures that involve the program (`getSignaturesForAddress`, finalized).
2. Drop failed transactions.
3. Read each remaining transaction (`getTransaction`, `json` encoding) and compare the program of every top-level instruction with the Ed25519 precompile (`Ed25519SigVerify111111111111111111111111111`).
4. Report how many examined transactions contain such an instruction, up to five example signatures, and the slot range.

Program ids are always static account keys in a transaction, so address lookup tables cannot hide the precompile (`docs/sources.md`, row 11).

**What the result means.** "k of n sampled transactions that involve this program also contain a precompile instruction." That is co-occurrence in one transaction. It does not show that the program reads the precompile's result, and a sample of recent transactions cannot show that a program never does. The label is `observed` because the transactions are on chain.

## Check 2: byte patterns in the program binary (heuristic)

The `ProgramData` account is read in chunks of 1 MiB, up to 10 MiB, and the binary is searched for:

| Pattern | Why it is searched |
| --- | --- |
| The 32 bytes of the Ed25519 precompile id | A program that checks which program produced a previous instruction compares against it |
| The 32 bytes of the Instructions sysvar id | Programs that read the precompile's instruction read this sysvar. So do programs that inspect instructions for other reasons |
| The text `sol_curve_` | Prefix of the curve syscalls (`docs/sources.md`, row 12) |
| The text `ed25519`, any case | Crate paths and messages embedded in a binary |
| The text `curve25519`, any case | Same |

**What the result means.** A match is never confirmation: it says a byte pattern is present. No match does not show that a program has no signature checks. Programs built for newer SBPF versions can call syscalls by number, which this search cannot see. The label is `heuristic` and every summary says so.

The account is padded with zeros after the binary. Reading stops at the first all-zero chunk and trailing zeros are not counted in `bytes_examined`.

## Bounds

| Bound | Value |
| --- | --- |
| Transactions sampled | 1 to 100, default 20 |
| Time for both checks | 30 s. Every RPC call is cut off when the budget runs out and what was read is kept |
| Program binary | 10 MiB, in 1 MiB requests |
| RPC calls | Rate limited and retried by the HTTP transport, like every other call |

## Failures are reported

If a check cannot run (rate limit, no recent successful transactions, budget exhausted, missing account) the scan still succeeds. The reason is added to the report's limitations, and the other check still runs. Result ids (`LODE-DEP-NNN`) count the results that exist.

## Not covered

- Signature checks that use no precompile and no pattern above, for example a verification library compiled into the program.
- Transactions older than the sample.
- Programs that are not upgradeable-loader programs.
- Anything about how users sign: wallets and clients are out of scope.
