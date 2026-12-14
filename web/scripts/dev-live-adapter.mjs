// Local development only. Serves the contract in docs/decisions/0009-web-live-scan-contract.md
// by running the real `lodemap scan` CLI for each request, so the website can show a real live scan
// before `lodemap-api` (task 8.1) exists. It starts one process per scan and allows one scan at a
// time, so it is not a production server. The scan is read-only.
//
//   cargo build --release -p lodemap-cli
//   node web/scripts/dev-live-adapter.mjs
//   LODEMAP_API_URL=http://127.0.0.1:4020 pnpm start -p 3111   (inside web/)
//
// Settings: `LODEMAP_BIN` (default ../target/release/lodemap), `LODEMAP_RPC_URL` (passed on to the
// CLI), `PORT` (default 4020).
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';

const BIN =
  process.env.LODEMAP_BIN ?? new URL('../../target/release/lodemap', import.meta.url).pathname;
const PORT = Number(process.env.PORT ?? '4020');
const MAX_BODY_BYTES = 2048;
// Shorter than the web server's limit (lib/scan-limits.ts) so the adapter answers first.
const SCAN_TIMEOUT_MS = 55_000;
const MAX_OUTPUT_BYTES = 3_000_000;
const CLUSTERS = ['mainnet-beta', 'devnet'];
const ADDRESS_SHAPE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

let busy = false;

function reply(response, status, headers, body) {
  response.writeHead(status, headers);
  response.end(body);
}

function problem(response, status, message, extra = {}) {
  reply(
    response,
    status,
    { 'content-type': 'application/json', ...extra },
    JSON.stringify({ message }),
  );
}

function runScan(address, cluster) {
  return new Promise((resolve) => {
    execFile(
      BIN,
      ['scan', address, '--cluster', cluster, '--format', 'json'],
      { timeout: SCAN_TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES, env: process.env },
      (error, stdout, stderr) => resolve({ error, stdout, stderr }),
    );
  });
}

async function handle(request, response, body) {
  let input;
  try {
    input = JSON.parse(body);
  } catch {
    return problem(response, 400, 'The body is not valid JSON.');
  }
  const address = typeof input?.address === 'string' ? input.address : '';
  const cluster = typeof input?.cluster === 'string' ? input.cluster : '';
  if (!ADDRESS_SHAPE.test(address))
    return problem(response, 400, 'The address is not valid base58.');
  if (!CLUSTERS.includes(cluster)) return problem(response, 400, 'Unsupported cluster.');
  if (busy) return problem(response, 429, 'A scan is already running.', { 'retry-after': '3' });

  busy = true;
  const { error, stdout, stderr } = await runScan(address, cluster).finally(() => {
    busy = false;
  });
  if (error?.killed) return problem(response, 504, 'The scan timed out.');
  if (error) {
    if (stderr.includes('does not exist on')) return reply(response, 404, {}, '');
    if (stderr.includes('429') || stderr.toLowerCase().includes('rate limit')) {
      return problem(response, 429, 'The RPC endpoint is rate limiting.', { 'retry-after': '10' });
    }
    if (stderr.includes('not a valid Solana address'))
      return problem(response, 400, 'Not a Solana address.');
    return problem(response, 502, 'The scan failed.');
  }
  reply(
    response,
    200,
    { 'content-type': 'application/json', 'x-lodemap-data-mode': 'live' },
    stdout,
  );
}

createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/scan') return reply(response, 404, {}, '');
  let body = '';
  let tooBig = false;
  request.on('data', (chunk) => {
    body += String(chunk);
    if (body.length > MAX_BODY_BYTES) tooBig = true;
  });
  request.on('end', () => {
    if (tooBig) return problem(response, 400, 'The request is too large.');
    void handle(request, response, body);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Lodemap dev adapter on http://127.0.0.1:${String(PORT)} using ${BIN}`);
});
