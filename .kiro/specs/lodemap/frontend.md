# Frontend plan: Lodemap

## 1. Brief

- **Subject:** a post-quantum risk scanner for Solana. Content is Solana addresses, authorities, control structures, risk scores, evidence, and byte-level signature sizes.
- **Audience:** (a) protocol and wallet developers, (b) security and risk leads at DAOs, custodians and exchanges, (c) reviewers who have three minutes.
- **Primary job:** paste an address, understand within seconds what is at risk and what to do first, and be able to trust and verify every claim.
- **Tone:** precise, calm, instrument-like. Closer to a lab report or an audit tool than a marketing page. No hype.

## 2. Design plan (reviewed against the brief)

### Direction

A measuring instrument, not a crypto landing page. Light-first, because reports are read, printed and shared in security reviews. The signature feature is the **Authority Map**: the scanned target sits at the centre, each authority sits on a ring by criticality, and the size of its marker reflects value controlled. It answers "what matters most" at a glance and doubles as the product's memorable image.

### Color tokens (named, to be contrast-checked in Phase 0)

| Token | Hex | Role |
| --- | --- | --- |
| `fog` | `#EEF2F3` | Page background |
| `paper` | `#FBFCFC` | Panels and report sheets |
| `kelp` | `#0E2B30` | Primary text, dark surfaces |
| `tide` | `#1F6F78` | Primary actions, links, selection |
| `beacon` | `#F2B134` | Elevated risk fill (badges, with `kelp` text) |
| `beacon-ink` | `#9E5D08` | Elevated risk marker and text on light surfaces |
| `flare` | `#BC3D29` | Critical risk marker and text |
| `line` | `#C5CFD2` | Decorative dividers and gridlines only |
| `line-strong` | `#74888D` | Input and control borders (needs 3:1) |

Contrast verified with a WCAG 2.x script (relative luminance): `kelp` on `fog` 13.24, on `paper` 14.52; `tide` on `fog` 5.17, on `paper` 5.67; `flare` on `fog` 4.85, on `paper` 5.32; `beacon-ink` on `fog` 4.63, on `paper` 5.08 (changed from `#A8650A`: it measured 4.11 on `fog`, and axe flagged it as body text); `line-strong` on `fog` 3.30, on `paper` 3.62; `paper` on `tide` 5.67; `kelp` on `beacon` 7.90. The first palette failed three checks (`flare` 4.31 on `fog`; `beacon` 1.68 to 1.84 as a marker; `line` 1.54 as a control border), so those tokens were changed. Re-run after any colour change.

Risk scale is a single ordered ramp (low, elevated, high; the highest level is called "High" in the UI because the engine, the CLI and SARIF use `high`; the colour token keeps the name `risk-critical`) paired with text labels and distinct marker shapes, so it works for colour-blind users and in grayscale print. No gradients as decoration. No Solana-brand gradient imitation.

### Dark theme (designed separately, not an inversion)

| Token | Hex | Role |
| --- | --- | --- |
| `abyss` | `#0A1B1F` | Page background |
| `deck` | `#11292E` | Panels and report sheets |
| `mist` | `#E4ECEE` | Primary text |
| `tide-lit` | `#4FB6C0` | Primary actions, links, selection |
| `beacon` | `#F2B134` | Elevated risk marker |
| `flare-lit` | `#FF7B63` | Critical risk marker |
| `line-dark` | `#284347` | Decorative dividers and gridlines only |
| `line-strong-dark` | `#60808A` | Input and control borders (needs 3:1) |

Dark contrast verified: `mist` on `abyss` 14.74, on `deck` 12.70; `tide-lit` on `abyss` 7.39, on `deck` 6.36; `flare-lit` on `abyss` 6.95, on `deck` 5.99; `beacon` on `deck` 8.05; `line-strong-dark` on `deck` 3.59, on `abyss` 4.16; `abyss` on `tide-lit` 7.39 and on `beacon` 9.34. `line-dark` (1.44 on `deck`) is decorative only.

Theme behaviour:

- Follows the system setting by default, with a toggle (light, dark, system) saved in local storage.
- Theme is applied before first paint to avoid a flash.
- Both themes use the same semantic tokens (`--bg`, `--panel`, `--text`, `--primary`, `--risk-elevated`, `--risk-critical`, `--border`) defined once as CSS variables.
- Every chart, badge, and focus ring is checked in both themes. Contrast checks run against both token sets in CI where possible.
- Dark theme is a first-class deliverable, not a later add-on. Print always uses the light theme.
- All hex values here are proposals. Verify contrast and adjust in Phase 0.

### Typography

| Role | Face (self-hosted) | Notes |
| --- | --- | --- |
| Interface and headings | Schibsted Grotesk (SIL OFL 1.1, verified in the google/fonts repository) | Humanist grotesque, readable at small sizes, distinct from the usual defaults |
| Addresses, hashes, byte counts | JetBrains Mono (SIL OFL 1.1, verified the same way) | Tabular figures, clear 0/O and 1/l/I |

Both licences permit self-hosting. Availability through `next/font/google` and Tamil or other script coverage are not needed for the English UI and not verified.

Scale (rem): 0.8125, 0.9375, 1, 1.25, 1.563, 2, 2.75. Body line length under 72 characters. Sentence case everywhere. No all-caps labels, no accenting a single headline word, no decorative numbering.

### Layout concept

Left-aligned, asymmetric two-column workspace on desktop (content left, evidence and detail right), single column on mobile. Generous whitespace, thin `line` rules only where they separate meaning (for example between findings), no card grids of identical boxes.

```text
Scan page (desktop)
+--------------------------------------------------------------+
| Lodemap                     Scan   PQ lab   Method    |
+--------------------------------------------------------------+
| Paste a Solana address                                       |
| [ 9xQe...F7a                                   ] [ Scan ]    |
| Cluster: mainnet-beta  RPC: default  Data: live              |
|                                                              |
| Result summary (left)            Authority Map (right)       |
| Highest risk: Upgrade authority        . . . . . .           |
| 1 high, 2 elevated, 3 low             .   (o)   .            |
| Based on slot 412,550,193            . [T]  o     .          |
|                                       .    o    .            |
| Findings                               . . . . .             |
| ---------------------------------------------------------    |
| Upgrade authority  single key   92   observed   [Evidence]   |
| Mint authority     multisig 3/5 41   observed   [Evidence]   |
| ...                                                          |
+--------------------------------------------------------------+
```

```text
PQ lab (desktop): Byte budget
Legacy limit 1,232 B     |-----------|
Transaction v1 4,096 B   |-----------------------------------|
Ed25519      [msg+sig====]
Falcon-512   [msg+sig+pk==========]
ML-DSA-44    [msg+sig+pk===================================]  headroom shown
SLH-DSA-128s [msg+sig+pk=============================================>] over limit
(measured values; assumptions listed under the chart)
```

### Principles

1. Show evidence next to every claim. A finding row opens an evidence drawer with RPC method, slot, account and raw value.
2. One bold element only: the Authority Map. Everything else stays quiet.
3. Say what is known and what is not: `observed` vs `heuristic` badges, `unavailable` instead of guesses, a limitations panel on every report.
4. Fast to first insight: result summary renders before the full report finishes; scanners stream progress.
5. Print and share are first-class: permalink to an immutable report snapshot, print stylesheet, JSON and SARIF download.

### Review against defaults

Checked the plan against common templated outputs: not cream-and-terracotta, not near-black with acid accent, not broadsheet hairlines, not identical rounded cards, no tracked all-caps eyebrows. Change made after review: removed a dark hero with glow effect that was in the first sketch because it signals "crypto landing page" and weakens the audit-tool tone. Dark mode is supported as a full theme (see above), but the identity stays instrument-like in both themes.

## 3. Information architecture

| Route | Purpose |
| --- | --- |
| `/` | Scan input, one live example result, short statement of what the tool does and does not do |
| `/scan/[id]` | Immutable report snapshot: summary, Authority Map, findings, plan, limitations |
| `/scan/[id]/finding/[findingId]` | Deep link to a finding with evidence |
| `/lab` | PQ lab: scheme sizes, transaction-fit calculator, recorded benchmark results |
| `/method` | Methodology: scoring formula, weights, sources, versions |
| `/about` | Scope, limitations, roadmap, licence, security contact, source link |
| `/api/*` or API service | Read-only endpoints |

## 4. Key components

| Component | Notes |
| --- | --- |
| `AddressInput` | Validates base58 and 32-byte length as you type, paste-friendly, clear error text |
| `ClusterBadge`, `DataModeBadge` | Always shows cluster and live vs recorded data |
| `ScanProgress` | Per-scanner status (queued, running, done, failed) |
| `AuthorityMap` | SVG, keyboard-navigable, tooltips on focus, table alternative |
| `RiskBadge` | Label, shape, and colour; score and formula version on hover and focus |
| `FindingsTable` | Sortable, filterable by role and basis, row opens evidence drawer |
| `EvidenceDrawer` | RPC method, slot, address, raw decoded fields, copy buttons |
| `PlanList` | Ordered steps with why, evidence link, dependency on registry availability |
| `ByteBudget` | Stacked bar per scheme against both limits; assumptions below |
| `SizeTable` | Measured sizes with the standard's expected values and match status |
| `LimitationsPanel` | Generated by the engine, always visible |
| `ExportMenu` | JSON, Markdown, SARIF, print |

## 5. States

| State | Behaviour |
| --- | --- |
| Empty | Input focused, one example address that loads a recorded report |
| Loading | Skeleton for summary, per-scanner progress, cancel button |
| Partial | Show completed scanners, mark failed ones with reason and retry |
| Error | Plain explanation and next step (for example "The RPC did not respond in 10 s. Try another RPC or retry.") |
| Recorded | Persistent banner: "Showing recorded data from slot N on date D." |
| Not found | Account does not exist on this cluster; offer cluster switch |
| Rate limited | Explain, show retry time |

## 6. Copy rules

- Say what happens: "Scan address", "Download SARIF", "Copy address".
- Errors never apologise and are never vague.
- Use the same words as the engine: authority, finding, evidence, scheme.
- Risk copy is factual: "Upgrade authority is a single Ed25519 key that can replace this program's code." No fear language.
- Registry copy is cautious: "Anza describes a PQ Key Registry planned for 31 March 2027. Its specification is not final."

## 7. Accessibility, performance, and quality targets

- WCAG 2.2 AA. Keyboard, screen reader, zoom, reduced motion verified with axe and manual checks.
- Responsive from 360 px to wide desktop; mobile gets list view first, map second.
- Performance budgets and test tooling as in `.kiro/steering/frontend-standards.md`.
- Motion: one short, purposeful animation when the Authority Map first draws after a scan. Everything else is state-change feedback only.

## 8. Build order

1. Tokens, type scale, base layout, `AddressInput`, `ClusterBadge`.
2. Static report page rendered from a recorded JSON fixture.
3. `FindingsTable`, `EvidenceDrawer`, `LimitationsPanel`.
4. `AuthorityMap` with table alternative.
5. PQ lab: `SizeTable`, `ByteBudget`.
6. Live API integration, loading and error states.
7. Export, print stylesheet, permalink.
8. Accessibility pass, performance pass, visual regression baselines.
9. Demo mode polish for the video.

## 9. Acceptance criteria

- A new visitor can scan the example address and explain the top risk within 30 seconds.
- Every number on screen links to evidence or a measured source.
- Axe reports no serious or critical issues on all routes. Lighthouse budgets met.
- Works fully with keyboard only. Works in print and grayscale.
- Recorded and live data are never confusable.

## 10. Current design decisions

These change sections 2 to 5 where they differ.

- **Theme:** dark by default. One icon button cycles dark, light and system. Print stays light.
- **Layout:** every block is a framed panel (`--panel` fill, `--border` line). The page is full width up to 1440 px. Text pages (PQ lab, Method, About) use a sticky "On this page" rail on wide screens.
- **Report page:** one-row scan bar, identity panel with a "Review first" line (the top finding, how it is controlled, its score), four key figures, a filter rail (severity, basis), the authority map (ring or table), the findings table, then plan, signature dependencies, export and limitations. On wide screens a sticky inspector shows one authority with its score calculation. On narrow screens the evidence drawer shows the same content.
- **Severity:** triangle (high), diamond (elevated), square (low), always with the word. "High" is the engine's word.
- **Home page:** a plain-words hero, the scan field, recorded samples, a recorded result with its map, the size table with a switch between the legacy (1,232 B) and version 1 (4,096 B) limits, and a block on the four ways to use Lodemap. Each way shows an exact state badge. The text is in `lib/use-cases.ts`. Update a badge when its state changes.
- **PQ lab:** a card per scheme, measured sizes, transaction fit with tabs for model A, B and C, and timings with their machine, build, runs and library versions. Highlight badges are computed from the data and need one clear winner.
- **Method page:** a formula calculator that offers only values the engine can produce. `lib/score-model.ts` repeats the tables of `docs/methodology.md`, and a test fails if they differ.
- **Feedback:** a short colour transition on controls (off for reduced motion and until the page has loaded), a spinner on the scan button, and on the loading page the real elapsed time against the limit. No step-by-step progress is shown because the server reports none.
- **Components:** shadcn/ui restyled to the tokens. Parts that need inline styles are replaced because of the Content-Security-Policy (ADR 0011).
