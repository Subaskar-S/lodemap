#!/usr/bin/env bash
# Makes or checks the Linux pixel baselines in the same Playwright image the CI `visual` job uses.
# Usage: scripts/visual-baselines-linux.sh update   (write the -linux.png files)
#        scripts/visual-baselines-linux.sh check    (compare, like CI)
set -euo pipefail
mode="${1:-check}"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image="$(grep -o 'mcr.microsoft.com/playwright:[^ ]*' "$root/.github/workflows/ci.yml" | head -1)"
node_major="$(tr -d 'v \n' < "$root/web/.nvmrc")"
case "$mode" in
  update) flag="--update-snapshots" ;;
  check) flag="" ;;
  *) echo "usage: $0 update|check" >&2; exit 2 ;;
esac
# Copy the sources into the container, so the host's node_modules and build output are not used.
docker run --rm --platform linux/amd64 --ipc=host \
  -v "$root":/src:ro -v "$root/web/e2e":/out \
  -e CI=true -e LODEMAP_VISUAL=1 -e LODEMAP_BUNDLED_BROWSER=1 \
  "$image" bash -ceu '
    mkdir /work && cd /src \
      && tar --exclude=node_modules --exclude=target --exclude=.next --exclude=.git \
             --exclude=local --exclude=.playwright-mcp --exclude=test-results -cf - . | tar -xf - -C /work
    cd /work/web
    base="https://nodejs.org/dist/latest-v'"$node_major"'.x"
    file="$(curl -fsSL "$base/SHASUMS256.txt" | grep -o "node-v[0-9.]*-linux-x64.tar.gz" | head -1)"
    curl -fsSL "$base/$file" | tar -xz -C /usr/local --strip-components=1
    npm install -g "$(node -p "require(\"./package.json\").packageManager")" && pnpm install --frozen-lockfile
    pnpm exec playwright test e2e/visual.spec.ts '"$flag"' || status=$?
    cp -R e2e/visual.spec.ts-snapshots/. /out/visual.spec.ts-snapshots/ 2>/dev/null || true
    exit "${status:-0}"
  '
