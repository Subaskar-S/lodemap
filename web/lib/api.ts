// Server-side only. Reads the Lodemap API and parses the answer with Ajv (see lib/schema.ts).
// The API address comes from `LODEMAP_API_URL` and never reaches the browser.
import { parseReport, ReportParseError } from '@/lib/report';
import { SCAN_TIMEOUT_MS } from '@/lib/scan-limits';
import type { ScanRequest } from '@/lib/generated/api';
import type { Report } from '@/lib/generated/report';

/** Clusters a visitor can pick. `custom` exists in reports but is not offered as an input. */
export const SCAN_CLUSTERS = ['mainnet-beta', 'devnet'] as const satisfies readonly ScanCluster[];
/** Clusters the API accepts. The type is generated from the Rust request type. */
export type ScanCluster = ScanRequest['cluster'];

/** Header the API must send so the page can say whether data is live or recorded. */
export const DATA_MODE_HEADER = 'x-lodemap-data-mode';

/** Largest response body the page accepts, in bytes. */
export const MAX_RESPONSE_BYTES = 2_000_000;

/** Whether the data came from a live cluster or from a recording. */
export type ApiDataMode = 'live' | 'recorded';

/** Every way a live scan can end. Nothing is hidden behind a default value. */
export type LiveScanOutcome =
  | { readonly kind: 'ok'; readonly report: Report; readonly mode: ApiDataMode }
  | { readonly kind: 'unconfigured' }
  | { readonly kind: 'not_found' }
  | { readonly kind: 'rate_limited'; readonly retryAfterSeconds: number | null }
  | { readonly kind: 'invalid_request'; readonly message: string }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'upstream_error'; readonly status: number }
  | { readonly kind: 'bad_response'; readonly problems: readonly string[] };

/** Every outcome except success: shared by scans and exports. */
export type LiveScanFailure = Exclude<LiveScanOutcome, { readonly kind: 'ok' }>;
/** What the scan needs. `fetchImpl` and `baseUrl` are injectable so tests need no network. */
export interface ScanDependencies {
  readonly baseUrl: string | undefined;
  /** Shared secret for the API. Sent as a bearer token, never to the browser. */
  readonly token?: string | undefined;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

/** Reads and checks `LODEMAP_API_URL`. Returns `undefined` when it is unset or not http(s). */
export function apiBaseUrl(
  raw: string | undefined = process.env.LODEMAP_API_URL,
): string | undefined {
  if (raw === undefined || raw.trim() === '') return undefined;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    return url.toString().replace(/\/$/, '');
  } catch {
    return undefined;
  }
}

/** Reads `LODEMAP_API_TOKEN`. Returns `undefined` when it is unset or blank. */
export function apiToken(
  raw: string | undefined = process.env.LODEMAP_API_TOKEN,
): string | undefined {
  const token = raw?.trim();
  return token === undefined || token === '' ? undefined : token;
}

/** Parses a `Retry-After` value in seconds. HTTP dates are not used by the Lodemap API. */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) return null;
  const seconds = Number(value);
  return Number.isInteger(seconds) && seconds >= 0 ? seconds : null;
}

/**
 * Asks the Lodemap API to scan one address. The caller has already checked the address; the API
 * checks it again. The response is parsed against the schema generated from the Rust types.
 */
export async function scanLive(
  request: Pick<ScanRequest, 'address' | 'cluster'>,
  deps: ScanDependencies,
): Promise<LiveScanOutcome> {
  if (deps.baseUrl === undefined) return { kind: 'unconfigured' };
  const fetchImpl = deps.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${deps.baseUrl}/scan`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(deps.token ? { authorization: `Bearer ${deps.token}` } : {}),
      },
      body: JSON.stringify(request),
      cache: 'no-store',
      signal: AbortSignal.timeout(deps.timeoutMs ?? SCAN_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return { kind: 'timeout' };
    return { kind: 'unreachable' };
  }

  const failure = await failureFor(response);
  if (failure) return failure;

  const mode = response.headers.get(DATA_MODE_HEADER);
  if (mode !== 'live' && mode !== 'recorded') {
    return {
      kind: 'bad_response',
      problems: [`The ${DATA_MODE_HEADER} header must be "live" or "recorded".`],
    };
  }
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (declared > MAX_RESPONSE_BYTES) {
    return { kind: 'bad_response', problems: ['The response is larger than the size limit.'] };
  }
  let text: string;
  try {
    text = await response.text();
  } catch {
    return { kind: 'unreachable' };
  }
  if (text.length > MAX_RESPONSE_BYTES) {
    return { kind: 'bad_response', problems: ['The response is larger than the size limit.'] };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { kind: 'bad_response', problems: ['The response is not valid JSON.'] };
  }
  try {
    const report = parseReport(json);
    if (report.target.address !== request.address) {
      return {
        kind: 'bad_response',
        problems: ['The report is for a different address than the one requested.'],
      };
    }
    return { kind: 'ok', report, mode };
  } catch (error) {
    if (error instanceof ReportParseError)
      return { kind: 'bad_response', problems: error.problems };
    throw error;
  }
}

/** Maps a non-success status to a typed outcome. Returns `undefined` for a 2xx answer. */
async function failureFor(response: Response): Promise<LiveScanFailure | undefined> {
  if (response.status === 404) return { kind: 'not_found' };
  if (response.status === 429) {
    return {
      kind: 'rate_limited',
      retryAfterSeconds: parseRetryAfter(response.headers.get('retry-after')),
    };
  }
  if (response.status === 400 || response.status === 422) {
    return { kind: 'invalid_request', message: await safeMessage(response) };
  }
  if (!response.ok) return { kind: 'upstream_error', status: response.status };
  return undefined;
}
async function safeMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    if (typeof body.message === 'string' && body.message.length <= 300) return body.message;
  } catch {
    // Fall through to the generic text below.
  }
  return 'The API rejected the request.';
}

/** Narrows a query value to a supported cluster, or `undefined`. */
export function parseCluster(value: string | undefined): ScanCluster | undefined {
  return SCAN_CLUSTERS.find((cluster) => cluster === value);
}
/** Formats the API can write. The report page parses only `json`; the others are passed through. */
export const EXPORT_FORMATS = [
  'json',
  'markdown',
  'html',
  'sarif',
  'cbom',
] as const satisfies readonly ExportFormat[];
/** Formats the API accepts. The type is generated from the Rust request type. */
export type ExportFormat = NonNullable<ScanRequest['format']>;
/** Narrows a query value to an export format, or `undefined`. */
export function parseExportFormat(value: string | undefined): ExportFormat | undefined {
  return EXPORT_FORMATS.find((format) => format === value);
}
/** A file written by the API, passed through unchanged. */
export type ExportOutcome =
  { readonly kind: 'ok'; readonly text: string; readonly contentType: string } | LiveScanFailure;
/**
 * Asks the Lodemap API for one address in one format and returns the text unchanged. The Rust
 * renderers are the only source of these formats, so nothing is rewritten here. This runs a new
 * scan, so its slot can differ from a report shown earlier.
 */
export async function exportLive(
  request: Required<ScanRequest>,
  deps: ScanDependencies,
): Promise<ExportOutcome> {
  if (deps.baseUrl === undefined) return { kind: 'unconfigured' };
  const fetchImpl = deps.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${deps.baseUrl}/scan`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(deps.token ? { authorization: `Bearer ${deps.token}` } : {}),
      },
      body: JSON.stringify(request),
      cache: 'no-store',
      signal: AbortSignal.timeout(deps.timeoutMs ?? SCAN_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return { kind: 'timeout' };
    return { kind: 'unreachable' };
  }
  const failure = await failureFor(response);
  if (failure) return failure;
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (declared > MAX_RESPONSE_BYTES) {
    return { kind: 'bad_response', problems: ['The response is larger than the size limit.'] };
  }
  let text: string;
  try {
    text = await response.text();
  } catch {
    return { kind: 'unreachable' };
  }
  if (text.length > MAX_RESPONSE_BYTES) {
    return { kind: 'bad_response', problems: ['The response is larger than the size limit.'] };
  }
  return {
    kind: 'ok',
    text,
    contentType: response.headers.get('content-type') ?? 'application/octet-stream',
  };
}
// Compile-time checks: a cluster or format added in Rust fails the build until these lists follow.
type MissingClusters = Exclude<ScanCluster, (typeof SCAN_CLUSTERS)[number]>;
type MissingFormats = Exclude<ExportFormat, (typeof EXPORT_FORMATS)[number]>;
export const LISTS_ARE_COMPLETE: [MissingClusters, MissingFormats] extends [never, never]
  ? true
  : never = true;
