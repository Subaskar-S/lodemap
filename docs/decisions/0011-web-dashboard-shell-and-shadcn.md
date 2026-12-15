# 0011. Web dashboard shell and shadcn/ui

Date: 2026-12-15. Status: accepted.

## Context

The web app had a light, text-heavy layout. The goal is a framed, multi-panel dashboard in the dark tokens of `frontend.md`, built on shadcn/ui as `frontend-standards.md` asks. ADR 0008 forbids inline `style` attributes.

## Evidence

- After adding the shadcn Checkbox and Tabs (Radix), the browser console showed 12 Content-Security-Policy errors on load: Radix sets `style="pointer-events:none"`, `style="outline:none"` and `style="animation-duration:0s"` in server-rendered markup, and `style-src` has no `unsafe-inline`.
- Button, Card, Badge, Table, Input, Label and Separator set no inline styles.

## Decision

- shadcn/ui (base `radix`, style `radix-nova`) is initialised in `web/`. Its semantic variables (`--background`, `--card`, `--primary`, `--input`, `--ring`) are mapped onto the existing tokens in `styles/tokens.css`, so no colour is added and both themes follow. The generated oklch palette is not used.
- Components that set inline styles are replaced by small project versions with the same names and look: `components/ui/tabs.tsx` (WAI-ARIA tabs with arrow keys) and `components/ui/checkbox.tsx` (native checkbox with the accent colour). Toggle and Toggle group were removed.
- The `cn` package that the shadcn CLI installed is wrong for this purpose; `lib/utils.ts` uses `clsx` and `tailwind-merge`.
- Dark is the default theme. A saved choice of light or system is respected. One icon button cycles dark, light and system. Print stays light.
- Severity shapes: triangle for high, diamond for elevated, square for low, on the map, the ring, the filters and the table.
- Layout: full-width scan bar, four key figures, a filter rail (260 px), the authority map (7 of 12 columns) and the findings table (5 of 12). Below `xl` the zones stack.

## Alternatives

- `style-src-attr 'unsafe-inline'`: keeps Radix unchanged, rejected because it loosens a policy that has no other need for it.
- Keep Radix Tabs and Checkbox and accept console errors: rejected, the browser tests require a clean console.

## Consequences

- Any new shadcn component must be checked for inline styles before use (`document.querySelectorAll('[style]')` in the browser, and the console).
- `radix-ui` stays as a dependency for `Slot`, Label and Separator.
