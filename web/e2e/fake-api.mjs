// Test-only stand-in for the Lodemap API (task 8.1 is not built yet). It answers with the recorded
// reports in `fixtures/`, and says "recorded" in the data-mode header, so a test can never show a
// recording as live data. A few reserved addresses trigger the error paths.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const FIXTURES = new URL('../fixtures/', import.meta.url).pathname;
const reports = new Map();
for (const name of readdirSync(FIXTURES)) {
  if (!name.endsWith('.report.json')) continue;
  const text = readFileSync(join(FIXTURES, name), 'utf8');
  reports.set(JSON.parse(text).target.address, text);
}

const SYSTEM_PROGRAM = '11111111111111111111111111111111';
const RATE_LIMITED = 'SysvarC1ock11111111111111111111111111111111';
const BROKEN = 'Stake11111111111111111111111111111111111111';
const SLOW = 'Vote111111111111111111111111111111111111111';

const server = createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/scan') {
    response.writeHead(404).end();
    return;
  }
  let body = '';
  request.on('data', (chunk) => {
    body += String(chunk);
  });
  request.on('end', () => {
    let address = '';
    let format = 'json';
    try {
      const parsed = JSON.parse(body);
      address = String(parsed.address);
      if (typeof parsed.format === 'string') format = parsed.format;
    } catch {
      response.writeHead(400, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ message: 'The body is not valid JSON.' }));
      return;
    }
    if (address === SYSTEM_PROGRAM) return void response.writeHead(404).end();
    if (address === RATE_LIMITED) return void response.writeHead(429, { 'retry-after': '7' }).end();
    if (address === BROKEN) return void response.writeHead(500).end();
    if (address === SLOW) {
      setTimeout(() => response.writeHead(404).end(), 1500);
      return;
    }
    const report = reports.get(address);
    if (report === undefined) return void response.writeHead(404).end();
    // Other formats are fakes: the real renderers are tested in Rust.
    const others = {
      markdown: ['text/markdown; charset=utf-8', `# Fake Markdown for ${address}\n`],
      html: ['text/html; charset=utf-8', `<!DOCTYPE html><p>Fake HTML for ${address}</p>\n`],
      sarif: ['application/json', '{"version":"2.1.0"}\n'],
      cbom: ['application/json', '{"bomFormat":"CycloneDX"}\n'],
    };
    const [type, text] = others[format] ?? ['application/json', report];
    response.writeHead(200, { 'content-type': type, 'x-lodemap-data-mode': 'recorded' });
    response.end(text);
  });
});

server.listen(4010, '127.0.0.1');
