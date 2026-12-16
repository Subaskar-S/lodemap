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

Contrast verified on 12 Dec 2026 with a WCAG 2.x script (relative luminance): `kelp` on `fog` 13.24, on `paper` 14.52; `tide` on `fog` 5.17, on `paper` 5.67; `flare` on `fog` 4.85, on `paper` 5.32; `beacon-ink` on `fog` 4.63, on `paper` 5.08 (changed from `#A8650A` on 14 Dec 2026: it measured 4.11 on `fog`, and axe flagged it as body text); `line-strong` on `fog` 3.30, on `paper` 3.62; `paper` on `tide` 5.67; `kelp` on `beacon` 7.90. The first palette failed three checks (`flare` 4.31 on `fog`; `beacon` 1.68 to 1.84 as a marker; `line` 1.54 as a control border), so those tokens were changed. Re-run after any colour change.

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

Dark contrast verified on 12 Dec 2026: `mist` on `abyss` 14.74, on `deck` 12.70; `tide-lit` on `abyss` 7.39, on `deck` 6.36; `flare-lit` on `abyss` 6.95, on `deck` 5.99; `beacon` on `deck` 8.05; `line-strong-dark` on `deck` 3.59, on `abyss` 4.16; `abyss` on `tide-lit` 7.39 and on `beacon` 9.34. `line-dark` (1.44 on `deck`) is decorative only.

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
| Interface and headings | Schibsted Grotesk (SIL OFL 1.1, verified in the google/fonts repository 12 Dec 2026) | Humanist grotesque, readable at small sizes, distinct from the usual defaults |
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

## 10. Dashboard revision (15 Dec 2026)

Decided with the maintainer after the first review. This section changes sections 2 and 4 where they differ.

- Dark is the default theme, with the tokens in section 2. A single icon button cycles dark, light and system. Print stays light.
- Every block sits in a framed panel (`--panel` fill, `--border` line, 1 px). Controls use `--border-strong`. Spacing between panels is `gap-3`. The page is full width up to 1440 px.
- Report layout: scan bar, four key figures (top risk score, authorities found, smallest measured PQ signature, snapshot slot), a 260 px filter rail (severity and basis with counts), the authority map (7 of 12 columns, with a ring and table switch) and the findings table (5 of 12). The zones stack below 1280 px.
- Severity shapes: triangle (high), diamond (elevated), square (low). The label "High" is the engine's word and stays.
- Components come from shadcn/ui, restyled to the tokens. Parts that need inline styles are replaced (ADR 0011).

## 11. Clarity and feedback revision (16 Dec 2026)

Decided after a review that found the home page hard to read for a newcomer. Changes sections 3 and 5 where they differ.

- The home page opens with a hero that says in plain words what Lodemap does, then the scan field, then recorded samples, then three things you get (which keys control it, how exposed each is, what to migrate first).
- A "Four ways to use Lodemap" block follows: website, command line, GitHub Action, HTTP API. Each card has a state badge in exact words (Live, Works today, Tested locally and not yet run on GitHub, Hosted API needs a token), a copyable example where one exists, and links to the guide. The text lives in `lib/use-cases.ts` and a test keeps the hosting vendor out of it. Update the badge when the state changes.
- The key-figure tiles were removed from the home page. The PQ size table already shows the measured figures.
- Every authority map has a short "how to read it" paragraph.
- Header: the current page is marked (`aria-current`, weight, underline), and a Source link opens the repository.
- Feedback: a 150 ms colour transition on links, buttons, tabs and inputs (reduced motion switches it off), a fade when a tab panel opens, a spinner on the scan button while the scan page opens, and on the loading page the real elapsed seconds against the time limit in a progress bar. There is no step-by-step progress because the scan runs on the server and reports none, and none is invented.
- A fade on every page change was tried and removed: it raised Largest Contentful Paint from about 0.9 s to above 2.5 s in Lighthouse.
- The About status list was out of date (it said live scans were not built) and now matches reality.

## 12. Inspector, calculator and limit switch (16 Dec 2026)

Built after a review of an outside design suggestion. Only the parts that fit the data and the honesty rules were taken. Changes sections 4 and 10 where they differ.

- Report page, wide screens (the `xl` breakpoint, 80 rem): the map and the findings table stack in the middle column. A sticky inspector on the right always shows one authority: role, control, basis, score calculation (for example `9,000 × 8,500 × 10,000 ÷ 10,000² = 76.5`), signers and evidence. It starts on the highest score. A click on a marker or a table row changes it, and the selected marker and row are highlighted. No drawer opens on a wide screen.
- Report page, narrow screens: no inspector. The same content opens in the evidence drawer, as before. The detail view now lists the score before the signers.
- Method page: "Try the formula". Selects offer only values the engine can produce (role, control, signatures required, Ed25519 signers, balance tier). The arithmetic is the same `recomputeScore` the reports use. `lib/score-model.ts` repeats the tables of `docs/methodology.md`, and `score-model.test.ts` reads that document and the recorded reports to fail when they differ. A new formula version needs a change in the Rust table, the document and this file.
- Home page: the size table has a switch between the legacy limit (1,232 B) and the version 1 limit (4,096 B), both from the recorded lab data. It compares one signature with the limit. A whole transaction carries more, and the text says so. The scale stays fixed so only the tick moves.
- PQ lab: a card per scheme (Ed25519 as the baseline, then ML-DSA-44, SLH-DSA-SHA2-128s and Falcon-512) with the measured sizes, the standard and its status, and the median timings. A highlight badge (smallest signature, smallest public key, fastest to verify, fastest to sign) is computed by `schemeHighlights` in `lib/pq-lab.ts` from the recorded data. It needs one clear winner among the post-quantum schemes, so a tie gives none, and timing badges need a timing for every scheme and a release build. In the recorded data Falcon-512 verifies fastest, not ML-DSA-44.
- PQ lab, transaction fit: tabs for model A, B and C show one model at a time under the Ed25519 baseline. The table behind the chart still lists every model.
- Transitions are off until the page has loaded. `public/theme-init.js` sets `data-motion` after the load event, and `globals.css` turns every transition off without it. Without this gate every control faded from the light theme to the dark one on each page load.

Not taken from the suggestion: sample tabs that replace the page in place (reports keep stable URLs), "fastest verify" or similar badges not computed from measured data, a hosted-explorer "recorded preview" label (live scans work), `cargo install --git` (it ignores the pinned toolchain and fails), and raw colour classes (tokens only).
