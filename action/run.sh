#!/usr/bin/env bash
# Runs `lodemap scan --list` for the GitHub Action and records the exit code.
# Inputs arrive as environment variables (never interpolated into this script).
set -euo pipefail

: "${LODEMAP_BIN:?path to the lodemap binary}"
: "${INPUT_ADDRESSES_FILE:?addresses-file is required}"
: "${INPUT_CLUSTER:=mainnet-beta}"
: "${INPUT_SAMPLE:=20}"
: "${INPUT_CONCURRENCY:=4}"
: "${INPUT_FAIL_ON:=}"
: "${INPUT_SIGNATURE_SCAN:=true}"
: "${INPUT_OUTPUT_FILE:=lodemap.sarif}"
: "${GITHUB_OUTPUT:=/dev/null}"

if [ -n "${LODEMAP_RPC_URL:-}" ]; then
  echo "::add-mask::${LODEMAP_RPC_URL}"
else
  # An unset secret reaches this script as an empty string. The CLI rejects an empty URL as
  # invalid, so remove the variable and let it use the default public endpoint.
  unset LODEMAP_RPC_URL
fi

args=(
  scan
  --list "$INPUT_ADDRESSES_FILE"
  --format sarif
  --out "$INPUT_OUTPUT_FILE"
  --sarif-artifact "$INPUT_ADDRESSES_FILE"
  --cluster "$INPUT_CLUSTER"
  --sample "$INPUT_SAMPLE"
  --concurrency "$INPUT_CONCURRENCY"
)
if [ -n "$INPUT_FAIL_ON" ]; then
  args+=(--fail-on "$INPUT_FAIL_ON")
fi
if [ "$INPUT_SIGNATURE_SCAN" = "false" ]; then
  args+=(--no-signature-scan)
fi

# Exit code 1 (a finding reached --fail-on) and 2 (error) must not stop the job
# before the SARIF file is uploaded. The final step of the action fails the job.
set +e
"$LODEMAP_BIN" "${args[@]}"
code=$?
set -e

{
  echo "exit-code=$code"
  echo "sarif-file=$INPUT_OUTPUT_FILE"
} >>"$GITHUB_OUTPUT"
echo "lodemap exited with code $code (0 ok, 1 finding reached --fail-on, 2 error)"
