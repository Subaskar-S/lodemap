#!/usr/bin/env bash
# Offline demo of Lodemap. Reads only recorded mainnet responses from fixtures/.
# No network, no key, no transaction. Run from the repository root:
#   scripts/demo.sh
set -euo pipefail
cd "$(dirname "$0")/.."

lodemap() { cargo run --quiet --locked -p lodemap-cli -- "$@"; }
step() { printf '\n== %s ==\n' "$1"; }

DAY1=fixtures/mainnet/2026-12-12
DAY2=fixtures/mainnet/2026-12-13
DAY3=fixtures/mainnet/2026-12-14

step "1. Measured post-quantum signature sizes (real keys, real signatures)"
lodemap pq sizes

step "2. Do they fit a transaction? Three labelled modelling assumptions"
lodemap pq fit --example sol-transfer

step "3. A token mint whose authorities are SPL multisigs (recorded 12 Dec 2026)"
lodemap scan EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v \
  --fixtures "$DAY1" --fixtures "$DAY2" --fail-on 90

step "4. An upgradeable program: signature dependencies with their basis (recorded 14 Dec 2026)"
lodemap scan DoVEsk76QybCEHQGzkvYPWLQu9gzNoZZZt3TPiL597e --fixtures "$DAY3"

step "5. The same scan as SARIF for code scanning"
out="$(mktemp -t lodemap-demo.XXXXXX)"
lodemap scan DoVEsk76QybCEHQGzkvYPWLQu9gzNoZZZt3TPiL597e \
  --fixtures "$DAY3" --format sarif --sarif-artifact addresses.txt --out "$out"
printf 'SARIF written to %s (%s bytes)\n' "$out" "$(wc -c <"$out" | tr -d ' ')"
rm -f "$out"

printf '\nTo scan live instead, drop the --fixtures flags. Live scans read from a public RPC endpoint.\n'
