# Contributing

Read `.kiro/steering/engineering-standards.md` first. It defines the definition of done and quality gates.

## Workflow

1. Open an issue or pick a task from `.kiro/specs/lodemap/tasks.md`.
2. Branch from `main` as `feat/<topic>` or `fix/<topic>`.
3. Keep changes small (about 400 lines at most).
4. Use Conventional Commits, for example `feat(scan): add program scanner`.
5. Run the gates locally (see `README.md`). CI runs the same checks.
6. Open a pull request using the template. State what was not verified.

## Rules that are never negotiable

- No invented data. If a value is unavailable, say so.
- No custom cryptography.
- No private keys or seed phrases in code, tests, logs or fixtures.
- Label every finding as observed or heuristic.

## Adding a dependency

State the reason in the PR. Check the licence is compatible with Apache-2.0 (`cargo deny check`), the release is recent, and there are no advisories.
