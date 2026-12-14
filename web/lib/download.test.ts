import { describe, expect, it, vi } from 'vitest';
import { handleDownload } from '@/lib/download';

const ADDRESS = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const BASE = 'https://api.example.test';

function query(values: Record<string, string>): URLSearchParams {
  return new URLSearchParams(values);
}

function fakeFetch(response: Response) {
  return vi.fn(() => Promise.resolve(response));
}

describe('handleDownload', () => {
  it('sends the file unchanged as an attachment that a browser will not render', async () => {
    const fetchImpl = fakeFetch(
      new Response('# Report\n', { headers: { 'content-type': 'text/markdown; charset=utf-8' } }),
    );
    const response = await handleDownload(
      query({ address: ADDRESS, cluster: 'devnet', format: 'markdown' }),
      { baseUrl: BASE, token: 'secret', fetchImpl },
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('# Report\n');
    expect(response.headers.get('content-disposition')).toBe(
      `attachment; filename="lodemap-${ADDRESS}-devnet.md"`,
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
  });

  it('asks the API for the format and sends the token only in a header', async () => {
    const fetchImpl = fakeFetch(new Response('{}'));
    await handleDownload(query({ address: ADDRESS, format: 'cbom' }), {
      baseUrl: BASE,
      token: 'secret',
      fetchImpl,
    });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = init.body;
    if (typeof body !== 'string') throw new Error('the request body must be a string');
    expect(url).toBe(`${BASE}/scan`);
    expect(JSON.parse(body)).toEqual({
      address: ADDRESS,
      cluster: 'mainnet-beta',
      format: 'cbom',
    });
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer secret');
    expect(body).not.toContain('secret');
  });

  it('names the cbom file with its own extension', async () => {
    const response = await handleDownload(query({ address: ADDRESS, format: 'cbom' }), {
      baseUrl: BASE,
      fetchImpl: fakeFetch(new Response('{}')),
    });
    expect(response.headers.get('content-disposition')).toContain('.cbom.json"');
  });

  it('rejects a bad address or format without calling the API', async () => {
    const fetchImpl = fakeFetch(new Response('{}'));
    const badAddress = await handleDownload(query({ address: 'nope', format: 'json' }), {
      baseUrl: BASE,
      fetchImpl,
    });
    const badFormat = await handleDownload(query({ address: ADDRESS, format: 'pdf' }), {
      baseUrl: BASE,
      fetchImpl,
    });
    expect(badAddress.status).toBe(400);
    expect(badFormat.status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('turns API failures into plain-text statuses', async () => {
    const cases: [Response, number][] = [
      [new Response('{}', { status: 404 }), 404],
      [new Response('{}', { status: 429, headers: { 'retry-after': '10' } }), 429],
      [new Response('{"message":"bad"}', { status: 422 }), 422],
      [new Response('{}', { status: 500 }), 502],
    ];
    for (const [upstream, expected] of cases) {
      const response = await handleDownload(query({ address: ADDRESS, format: 'sarif' }), {
        baseUrl: BASE,
        fetchImpl: fakeFetch(upstream),
      });
      expect(response.status).toBe(expected);
      expect(response.headers.get('content-type')).toContain('text/plain');
    }
    const limited = await handleDownload(query({ address: ADDRESS, format: 'sarif' }), {
      baseUrl: BASE,
      fetchImpl: fakeFetch(new Response('{}', { status: 429, headers: { 'retry-after': '10' } })),
    });
    expect(limited.headers.get('retry-after')).toBe('10');
  });

  it('says downloads are off when no API is configured', async () => {
    const response = await handleDownload(query({ address: ADDRESS, format: 'json' }), {
      baseUrl: undefined,
    });
    expect(response.status).toBe(503);
  });
});
