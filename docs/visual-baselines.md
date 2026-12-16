# Visual baselines

Pixel baselines catch layout changes that unit tests miss. They cover the first screen of `/`, `/scan/token-2022-mint` and `/lab` at 360, 768 and 1440 px (`web/e2e/visual.spec.ts`).

## Why two sets

Pixels depend on the operating system's font rendering and on the browser build. So there are two sets of files in `web/e2e/visual.spec.ts-snapshots/`:

| Files | Made in | Checked by |
|---|---|---|
| `*-darwin.png` | The maintainer's Mac, with the installed Google Chrome | `pnpm e2e:visual` on that Mac |
| `*-linux.png` | The pinned Playwright container on GitHub, with its bundled Chromium | The `visual` job in CI |

The CI `e2e` job (behaviour and accessibility tests) skips this file, because the runner's Chrome changes with the runner image. The `visual` job runs it inside `mcr.microsoft.com/playwright:v1.66.0-noble`, pinned by digest in `.github/workflows/ci.yml`. The image carries the browser and the fonts, so a runner update cannot change a pixel. No Docker is needed on the maintainer's machine.

## Make the Linux baselines

The `visual` job runs only when started by hand, until the `-linux` files are complete.

1. Push the branch. In GitHub, open Actions, choose CI, and run the workflow on that branch with `update_baselines` ticked.
2. Download the `linux-baselines` artifact when the run ends.
3. Copy the images into `web/e2e/visual.spec.ts-snapshots/`, review them, and commit them.
4. Remove the `if: github.event_name == 'workflow_dispatch'` line from the `visual` job, so it runs on every push and pull request.

Repeat steps 1 to 3 after an intended visual change. When Playwright is upgraded in `web/package.json`, change the image tag and digest in `ci.yml` to the same version first.

## Tolerance

A test fails when more than 1 percent of pixels differ (`maxDiffPixelRatio: 0.01`). A small text change can stay inside that. Review the images in a pull request instead of trusting a green run alone.

## Status

No `-linux` files are committed. The home page and report layouts changed on 16 December 2026 (a "Review first" line and a one-row scan bar on reports), so the earlier home files were removed. Generate all of them with the manual `visual` job. The macOS files are current. Nothing has run on GitHub yet. `[VERIFY]` the whole flow on the first manual run.
