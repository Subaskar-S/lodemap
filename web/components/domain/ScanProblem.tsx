import Link from 'next/link';
import { SCAN_TIMEOUT_SECONDS } from '@/lib/scan-limits';
import type { ScanCluster } from '@/lib/api';
import type { LiveScanOutcome } from '@/lib/api';

type Problem = Exclude<LiveScanOutcome, { kind: 'ok' }>;

interface ScanProblemProps {
  readonly problem: Problem;
  readonly address: string;
  readonly cluster: ScanCluster;
}

interface Message {
  readonly title: string;
  readonly body: string;
  /** Show a retry link. Not offered when retrying cannot help. */
  readonly retry: boolean;
}

/** Plain explanation and next step for every way a live scan can fail. */
export function describeProblem(problem: Problem, cluster: ScanCluster): Message {
  switch (problem.kind) {
    case 'unconfigured':
      return {
        title: 'Live scanning is not available on this server',
        body: 'This deployment has no Lodemap API configured, so nothing was fetched. The recorded reports below are real mainnet-beta responses replayed offline.',
        retry: false,
      };
    case 'not_found':
      return {
        title: `No account at this address on ${cluster}`,
        body: 'The cluster has no account for this address. Check the address, or try the other cluster.',
        retry: false,
      };
    case 'rate_limited':
      return {
        title: 'Too many scans right now',
        body:
          problem.retryAfterSeconds === null
            ? 'The API asked for a pause and gave no time. Wait a minute and try again.'
            : `The API asked for a pause. Try again in ${String(problem.retryAfterSeconds)} seconds.`,
        retry: true,
      };
    case 'invalid_request':
      return { title: 'The API rejected this request', body: problem.message, retry: false };
    case 'timeout':
      return {
        title: 'The scan took too long',
        body: `The API did not answer within ${String(SCAN_TIMEOUT_SECONDS)} seconds. Retry, or scan a smaller target.`,
        retry: true,
      };
    case 'unreachable':
      return {
        title: 'The Lodemap API could not be reached',
        body: 'The request did not get an answer. The API may be down. Retry in a moment.',
        retry: true,
      };
    case 'upstream_error':
      return {
        title: 'The Lodemap API returned an error',
        body: `The API answered with HTTP ${String(problem.status)}. Retry in a moment. If it keeps happening, open an issue on the project repository.`,
        retry: true,
      };
    case 'bad_response':
      return {
        title: 'The API answer was not a valid report',
        body: `The page refused to show it, so no unchecked data is displayed. Problem: ${problem.problems.slice(0, 3).join('; ')}.`,
        retry: false,
      };
  }
}

/** Error panel for a live scan. It always offers a way forward. */
export function ScanProblem({ problem, address, cluster }: ScanProblemProps) {
  const message = describeProblem(problem, cluster);
  const other: ScanCluster = cluster === 'mainnet-beta' ? 'devnet' : 'mainnet-beta';
  const retryHref = `/scan/live?address=${encodeURIComponent(address)}&cluster=${cluster}`;
  const otherHref = `/scan/live?address=${encodeURIComponent(address)}&cluster=${other}`;
  return (
    <section
      aria-labelledby="problem-title"
      className="border-line-strong bg-panel flex flex-col gap-4 rounded border p-6"
    >
      <h1 id="problem-title" className="text-xl font-semibold">
        {message.title}
      </h1>
      <p className="max-w-[60ch]">{message.body}</p>
      <p className="text-muted font-mono text-sm break-all">{address}</p>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {message.retry ? (
          <li>
            <Link
              href={retryHref}
              className="text-primary font-medium underline underline-offset-4"
            >
              Retry this scan
            </Link>
          </li>
        ) : null}
        {problem.kind === 'not_found' ? (
          <li>
            <Link
              href={otherHref}
              className="text-primary font-medium underline underline-offset-4"
            >
              Scan on {other}
            </Link>
          </li>
        ) : null}
        <li>
          <Link href="/" className="text-primary font-medium underline underline-offset-4">
            Back to the recorded reports
          </Link>
        </li>
      </ul>
    </section>
  );
}
