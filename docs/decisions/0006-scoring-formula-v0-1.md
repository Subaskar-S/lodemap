# 0006. Scoring formula v0.1 and score factors in the report

Date: 2026-12-13. Status: accepted.

## Context

Requirement R4 asks for an explainable, deterministic score that a reviewer can trace to its factors. The design gave the shape `role * control * value / scale` but not the numbers.

## Decision

- Formula: `score = role_weight * control_factor * value_factor / 10000^2`, integers in basis points, division rounds down. Numbers and rationale are in `docs/methodology.md`.
- Scoring lives in `lodemap-core::score`, not a separate crate. It is a pure function and is tested without I/O. Split it out if it grows.
- Each `Finding` carries `factors` (role weight, control factor, value factor, and where the value factor came from). The JSON schema and TypeScript types were regenerated. The schema version stays `0.1.0` because no report has been released.
- Value factor uses SOL balance tiers only. Tokens are not priced, so any token balance above zero sets a floor. Roles that do not depend on a balance use the full factor, and the report says value is not measured for them.
- Multisig reduction counts only on-curve signers and is capped at 4000 basis points. It is operational risk, not quantum immunity.
- Unknown and program controllers are scored conservatively, not as safe.

## Alternatives

- Floating-point or logarithmic value curve: rejected. Integer tiers are easier to explain and identical on every platform.
- Putting only the final score in the report: rejected. A reviewer could not recompute it.

## Consequences

- Weights are judgement calls. Changing one needs a new formula version and a methodology update. A test fails if the weight table and the document disagree.
- Scores of upgrade, mint and freeze authorities ignore the value the program or token holds until that value is measured.
