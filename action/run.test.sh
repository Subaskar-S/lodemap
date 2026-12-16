#!/usr/bin/env bash
# Regression test for action/run.sh: an unset secret reaches the script as an empty
# LODEMAP_RPC_URL, and the script must remove it so the CLI does not reject an empty URL.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fake="$(mktemp)"
trap 'rm -f "$fake"' EXIT
cat >"$fake" <<'FAKE'
#!/usr/bin/env bash
if [ "${LODEMAP_RPC_URL+set}" = set ]; then
  echo "LODEMAP_RPC_URL is still set" >&2
  exit 2
fi
exit 0
FAKE
chmod +x "$fake"
out="$(LODEMAP_BIN="$fake" INPUT_ADDRESSES_FILE=x LODEMAP_RPC_URL='' bash "$here/run.sh")"
case "$out" in
  *"exited with code 0"*) echo "ok: an empty LODEMAP_RPC_URL is removed" ;;
  *) echo "FAIL: $out" >&2; exit 1 ;;
esac
