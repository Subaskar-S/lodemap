// Server-side only. Turns a download request into a file or a plain-text problem.
import { checkAddress } from '@/lib/address';
import {
  exportLive,
  parseCluster,
  parseExportFormat,
  type LiveScanFailure,
  type ScanDependencies,
} from '@/lib/api';
import { exportFileName } from '@/lib/export';

const HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
} as const;

function problem(status: number, message: string, extra: Record<string, string> = {}): Response {
  return new Response(`${message}\n`, {
    status,
    headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8', ...extra },
  });
}

/** Status and plain-text message for each way an export can fail. */
export function describeFailure(failure: LiveScanFailure): Response {
  switch (failure.kind) {
    case 'unconfigured':
      return problem(503, 'This server has no Lodemap API configured, so downloads are off.');
    case 'not_found':
      return problem(404, 'The account does not exist on this cluster.');
    case 'rate_limited':
      return problem(
        429,
        'The scan is rate limited. Try again shortly.',
        failure.retryAfterSeconds === null
          ? {}
          : { 'retry-after': String(failure.retryAfterSeconds) },
      );
    case 'invalid_request':
      return problem(422, failure.message);
    case 'timeout':
      return problem(504, 'The scan took too long.');
    case 'unreachable':
      return problem(502, 'The Lodemap API could not be reached.');
    case 'upstream_error':
      return problem(502, `The Lodemap API answered with status ${String(failure.status)}.`);
    case 'bad_response':
      return problem(
        502,
        `The Lodemap API sent an answer that was not accepted: ${failure.problems.join(' ')}`,
      );
  }
}

/**
 * Handles `?address=&cluster=&format=`. Every value is checked here, and the API checks them
 * again. The file is what the Rust renderers wrote, passed through unchanged and sent as an
 * attachment with `nosniff`, so a browser never renders it as a page.
 */
export async function handleDownload(
  params: URLSearchParams,
  deps: ScanDependencies,
): Promise<Response> {
  const check = checkAddress(params.get('address') ?? '');
  if (!check.ok) return problem(400, check.reason);
  const format = parseExportFormat(params.get('format') ?? undefined);
  if (format === undefined) {
    return problem(400, 'The format must be json, markdown, html, sarif or cbom.');
  }
  const cluster = parseCluster(params.get('cluster') ?? undefined) ?? 'mainnet-beta';
  const outcome = await exportLive({ address: check.address, cluster, format }, deps);
  if (outcome.kind !== 'ok') return describeFailure(outcome);
  return new Response(outcome.text, {
    status: 200,
    headers: {
      ...HEADERS,
      'content-type': outcome.contentType,
      'content-disposition': `attachment; filename="${exportFileName(check.address, cluster, format)}"`,
    },
  });
}
