import { describe, expect, it } from 'vitest';
import wallet from '@/fixtures/wallet.report.json';
import {
  DATA_MODE_HEADER,
  MAX_RESPONSE_BYTES,
  apiBaseUrl,
  apiToken,
  parseCluster,
  parseRetryAfter,
  scanLive,
} from '@/lib/api';

const ADDRESS = wallet.target.address;
const REQUEST = { address: ADDRESS, cluster: 'mainnet-beta' } as const;
const BASE = 'https://api.example.test';

function respond(body: BodyInit | null, init: ResponseInit = {}): typeof fetch {
  return () => Promise.resolve(new Response(body, init));
}

function okInit(mode = 'live'): ResponseInit {
  return { status: 200, headers: { [DATA_MODE_HEADER]: mode } };
}

describe('apiBaseUrl', () => {
  it('is undefined when unset, empty or not http', () => {
    expect(apiBaseUrl(undefined)).toBeUndefined();
    expect(apiBaseUrl('  ')).toBeUndefined();
    expect(apiBaseUrl('ftp://x.test')).toBeUndefined();
    expect(apiBaseUrl('not a url')).toBeUndefined();
  });

  it('drops a trailing slash', () => {
    expect(apiBaseUrl('https://api.example.test/')).toBe(BASE);
  });
});

describe('apiToken', () => {
  it('is undefined when unset or blank, and trimmed otherwise', () => {
    expect(apiToken(undefined)).toBeUndefined();
    expect(apiToken('   ')).toBeUndefined();
    expect(apiToken(' s3cret ')).toBe('s3cret');
  });
});

describe('parseRetryAfter and parseCluster', () => {
  it('reads whole seconds only', () => {
    expect(parseRetryAfter('12')).toBe(12);
    expect(parseRetryAfter('-1')).toBeNull();
    expect(parseRetryAfter('1.5')).toBeNull();
    expect(parseRetryAfter('soon')).toBeNull();
    expect(parseRetryAfter(null)).toBeNull();
  });

  it('accepts only the offered clusters', () => {
    expect(parseCluster('devnet')).toBe('devnet');
    expect(parseCluster('custom')).toBeUndefined();
    expect(parseCluster(undefined)).toBeUndefined();
  });
});

describe('scanLive', () => {
  it('reports unconfigured without calling the network', async () => {
    const fetchImpl: typeof fetch = () => Promise.reject(new Error('must not be called'));
    expect(await scanLive(REQUEST, { baseUrl: undefined, fetchImpl })).toEqual({
      kind: 'unconfigured',
    });
  });

  it('returns a parsed report with the data mode the API declared', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(JSON.stringify(wallet), okInit('recorded')),
    });
    expect(outcome.kind).toBe('ok');
    if (outcome.kind === 'ok') {
      expect(outcome.mode).toBe('recorded');
      expect(outcome.report.target.address).toBe(ADDRESS);
    }
  });

  it('posts the request as JSON to /scan', async () => {
    let seen: { url: string; body: string } | null = null;
    const fetchImpl: typeof fetch = (input, init) => {
      seen = {
        url: typeof input === 'string' ? input : 'non-string',
        body: typeof init?.body === 'string' ? init.body : 'non-string',
      };
      return Promise.resolve(new Response('{}', { status: 404 }));
    };
    await scanLive(REQUEST, { baseUrl: BASE, fetchImpl });
    expect(seen).toEqual({ url: `${BASE}/scan`, body: JSON.stringify(REQUEST) });
  });

  it('sends the token as a bearer header, and no header without one', async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: typeof fetch = (_input, init) => {
      seen.push(new Headers(init?.headers).get('authorization'));
      return Promise.resolve(new Response(null, { status: 404 }));
    };
    await scanLive(REQUEST, { baseUrl: BASE, token: 's3cret', fetchImpl });
    await scanLive(REQUEST, { baseUrl: BASE, fetchImpl });
    expect(seen).toEqual(['Bearer s3cret', null]);
  });

  it('maps 404 to not_found', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(null, { status: 404 }),
    });
    expect(outcome).toEqual({ kind: 'not_found' });
  });

  it('maps 429 to rate_limited with the retry time', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(null, { status: 429, headers: { 'retry-after': '30' } }),
    });
    expect(outcome).toEqual({ kind: 'rate_limited', retryAfterSeconds: 30 });
  });

  it('passes on a short API message for a rejected request', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(JSON.stringify({ message: 'Unsupported cluster.' }), { status: 400 }),
    });
    expect(outcome).toEqual({ kind: 'invalid_request', message: 'Unsupported cluster.' });
  });

  it('uses a generic message when the rejection has no usable body', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond('nope', { status: 422 }),
    });
    expect(outcome).toEqual({ kind: 'invalid_request', message: 'The API rejected the request.' });
  });

  it('maps other failures to upstream_error', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(null, { status: 502 }),
    });
    expect(outcome).toEqual({ kind: 'upstream_error', status: 502 });
  });

  it('maps a network failure to unreachable', async () => {
    const fetchImpl: typeof fetch = () => Promise.reject(new TypeError('fetch failed'));
    expect(await scanLive(REQUEST, { baseUrl: BASE, fetchImpl })).toEqual({ kind: 'unreachable' });
  });

  it('maps an aborted request to timeout', async () => {
    const fetchImpl: typeof fetch = () =>
      Promise.reject(new DOMException('The operation timed out.', 'TimeoutError'));
    expect(await scanLive(REQUEST, { baseUrl: BASE, fetchImpl })).toEqual({ kind: 'timeout' });
  });

  it('refuses a report without a data mode header', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(JSON.stringify(wallet), { status: 200 }),
    });
    expect(outcome.kind).toBe('bad_response');
  });

  it('refuses a data mode it does not know', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(JSON.stringify(wallet), okInit('maybe')),
    });
    expect(outcome.kind).toBe('bad_response');
  });

  it('refuses text that is not JSON', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond('<html>', okInit()),
    });
    expect(outcome).toEqual({
      kind: 'bad_response',
      problems: ['The response is not valid JSON.'],
    });
  });

  it('refuses JSON that does not match the report schema', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond(JSON.stringify({ findings: 1 }), okInit()),
    });
    expect(outcome.kind).toBe('bad_response');
    if (outcome.kind === 'bad_response') expect(outcome.problems.length).toBeGreaterThan(0);
  });

  it('refuses a report for a different address than requested', async () => {
    const outcome = await scanLive(
      { address: '11111111111111111111111111111111', cluster: 'mainnet-beta' },
      { baseUrl: BASE, fetchImpl: respond(JSON.stringify(wallet), okInit()) },
    );
    expect(outcome.kind).toBe('bad_response');
  });

  it('refuses a body over the size limit', async () => {
    const outcome = await scanLive(REQUEST, {
      baseUrl: BASE,
      fetchImpl: respond('x'.repeat(MAX_RESPONSE_BYTES + 1), okInit()),
    });
    expect(outcome).toEqual({
      kind: 'bad_response',
      problems: ['The response is larger than the size limit.'],
    });
  });
});
