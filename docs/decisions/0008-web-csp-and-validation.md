# 0008. Web content security policy and data validation

Date: 2026-12-14. Status: accepted.

## Context

The web app must run with a strict Content-Security-Policy (`.kiro/steering/frontend-standards.md`) and must parse every document with a runtime validator before components use it. API types must be generated from the Rust types.

## Evidence

- The first attempt followed the Next.js guide for hash-based CSP (`experimental.sri` with `script-src 'self'`). In the browser, 11 inline scripts that Next.js emits for hydration were blocked, so the page would not hydrate. Subresource integrity covers external scripts only.
- Ajv builds validators with `new Function`. With `script-src 'self'` and no `unsafe-eval`, the browser blocked it (`EvalError`) as soon as a client component imported the parser.
- Inline `style` attributes were blocked by `style-src 'self' 'nonce-...'`. The authority map used two.

## Decision

- `web/proxy.ts` sets a fresh nonce and a strict policy on every page request. The root layout calls `await connection()`, so pages render per request and Next.js can apply the nonce. `strict-dynamic` is left out, so `'self'` still allows same-origin chunks and `public/theme-init.js`.
- No inline style attributes. Animation delays and other values are static class names.
- Validators run on the server only (`lib/schema.ts`, `lib/report.ts`, `lib/pq-lab-parse.ts`). An ESLint rule stops components from importing them. Client components receive parsed data as props. Pure helpers live in other files (`lib/pq-lab.ts`).
- Types and schema copies are generated from `docs/schema/*.schema.json` by `pnpm gen:types`, and `pnpm gen:types:check` fails on drift. Rust tests fail when a committed schema is out of date.
- Ajv is used instead of zod because it validates the Rust-generated schema directly, so there is no second hand-written definition.

## Alternatives

- `script-src 'unsafe-inline'`: simplest, rejected because it removes most of the protection of the policy.
- Hash-based CSP computed after the build: pages stay static, but the inline hydration scripts change on every build and every page, so it needs custom tooling.
- Ajv standalone code (precompiled validators): would allow parsing in the browser. Deferred until a client-side fetch needs it.
- zod: widely used, but needs a second definition of every type.

## Consequences

- Pages are not static. This costs little because live scans need a server anyway.
- A client-side fetch of a new document needs either a server component or route handler that parses it, or precompiled validators.
- Every new external origin (fonts, analytics, an API host) needs a deliberate edit of `proxy.ts`.
