---
inclusion: fileMatch
fileMatchPattern: "web/**"
---

# Frontend standards

Design source of truth: `.kiro/specs/lodemap/frontend.md`. Read it before building any UI.

## Stack

- Next.js (App Router) with TypeScript, React, Tailwind CSS, Radix primitives (via shadcn/ui, restyled to the project tokens). **[VERIFY current stable versions in Phase 0 and pin them.]**
- Package manager: `pnpm`, pinned with the `packageManager` field. Node pinned in `.nvmrc`.
- Charts: custom SVG with visx or d3 modules for the Authority Map and Byte Budget. Recharts only for simple series if needed.
- Fonts: self-hosted through `next/font`. Licences must permit it.

## TypeScript rules (`tsconfig.json`)

`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `noFallthroughCasesInSwitch: true`, `verbatimModuleSyntax: true`. No `any`. No non-null `!`. No `@ts-ignore` (use `@ts-expect-error` with a reason).

## Lint and format

- ESLint flat config with `typescript-eslint` strict type-checked, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `eslint-plugin-import` ordering, `eslint-plugin-testing-library`. `--max-warnings 0`.
- Prettier with `prettier-plugin-tailwindcss`. Print width 100, single quotes off, trailing commas all.
- Forbid: `console.*` in committed code, default exports except Next.js route files, relative imports that climb more than two levels (use `@/` alias).

## Data and contracts

- API types and client are generated from the Rust OpenAPI document. Hand-written API types are not allowed.
- Every response is parsed with a runtime validator (zod generated from the schema or hand-checked against it) before it reaches components.
- Server state through TanStack Query or React Server Components fetch; no global state libraries unless justified.
- Money and byte values come from the API as integers. Format only at the edge with one shared formatter module.

## Components

- Structure: `app/` routes, `components/ui/` primitives, `components/domain/` product components, `lib/` pure logic, `styles/` tokens.
- One component per file, props typed with an explicit interface, no prop spreading to DOM without filtering.
- All states are designed and implemented: loading, empty, partial, error, replay (recorded data), success.
- Every domain component has a Storybook story or an example page and a Vitest test for its logic.
- Design tokens live in CSS variables defined once; no raw hex values in components.

## Accessibility (WCAG 2.2 AA minimum)

- Semantic HTML first. Visible focus ring. Full keyboard operation. Skip link.
- Contrast: text 4.5:1, large text and UI 3:1, verified with a tool, not by eye.
- Color is never the only signal: risk uses label, icon, and position as well.
- Every chart has a table alternative and a text summary.
- Respect `prefers-reduced-motion`. Motion only when it explains a change.
- Touch targets at least 44 px on mobile. Support zoom to 200% without loss.

## Performance budgets (measured with Lighthouse CI; set exact numbers in Phase 0)

- LCP under 2.5 s, CLS under 0.1, INP under 200 ms on a mid-range mobile profile.
- No layout shift from fonts. Images optimized. No unused JS from chart libraries on pages that do not use them.

## Security

- No wallet adapter, no private key input, no `eval`, no `dangerouslySetInnerHTML` without sanitization and review.
- Strict Content Security Policy, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame protections, set in `next.config`.
- All user addresses validated (base58, 32 bytes) client-side and again on the server.
- Never expose RPC provider keys to the browser.

## Testing

- Unit: Vitest. Components: Testing Library. E2E: Playwright against a server running in replay mode (recorded fixtures). Accessibility: axe in E2E. Visual regression: Playwright screenshots on key pages at three widths.
- Replay mode data is labelled in the UI so nobody mistakes it for live data.
