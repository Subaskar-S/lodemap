# Visual baselines

Pixel baselines catch layout changes that unit tests miss. They cover the first screen of `/`, `/scan/token-2022-mint` and `/lab` at 360, 768 and 1440 px (`web/e2e/visual.spec.ts`).

## Why two sets

Pixels depend on the operating system's font rendering and on the browser build. So there are two sets of files in `web/e2e/visual.spec.ts-snapshots/`:

| Files | Made in | Checked by |
|---|---|---|
| `*-darwin.png` | The maintainer's Mac, with the installed Google Chrome | `pnpm e2e:visual` on that Mac |
| `*-linux.png` | The pinned Playwright container, with its bundled Chromium | The `visual` job in CI, and `scripts/visual-baselines-linux.sh check` |

The CI `e2e` job (behaviour and accessibility tests) skips this file, because the runner's Chrome changes with the runner image. The `visual` job runs it inside `mcr.microsoft.com/playwright:v1.66.0-noble`, pinned by digest in `.github/workflows/ci.yml`. The image carries the browser and the fonts, so a runner update cannot change a pixel.

## Make or check the Linux baselines

Docker is needed. The script reads the image from `ci.yml`, copies the sources into a `linux/amd64` container, installs the pinned Node and pnpm, builds the site and runs the tests.

```sh
scripts/visual-baselines-linux.sh update   # write the -linux.png files
scripts/visual-baselines-linux.sh check    # compare, like CI
```

Run `update` after an intended visual change, and review the changed images in the pull request. When Playwright is upgraded in `web/package.json`, change the image tag and digest in `ci.yml` to the same version, then run `update`.

## Tolerance

A test fails when more than 1 percent of pixels differ (`maxDiffPixelRatio: 0.01`). A small text change can stay inside that. Review the images in a pull request instead of trusting a green run alone.

## Status

The Linux baselines were made and checked locally on 16 December 2026 on an Apple Silicon Mac, with the container running as `linux/amd64`. The `visual` job has not run on GitHub yet. `[VERIFY]` after the first run.
