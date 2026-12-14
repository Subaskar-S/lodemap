import Link from 'next/link';
import { LiveDataBanner } from '@/components/domain/LiveDataBanner';
import { DataModeBanner } from '@/components/domain/DataModeBanner';
import { ReportView } from '@/components/domain/ReportView';
import { ScanProblem } from '@/components/domain/ScanProblem';
import { checkAddress } from '@/lib/address';
import { apiBaseUrl, apiToken, parseCluster, scanLive } from '@/lib/api';
import type { Metadata } from 'next';

interface PageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const metadata: Metadata = { title: 'Live scan' };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** A scan of any address through the Lodemap API. The address is checked here again. */
export default async function LiveScanPage({ searchParams }: PageProps) {
  const query = await searchParams;
  const cluster = parseCluster(first(query.cluster)) ?? 'mainnet-beta';
  const check = checkAddress(first(query.address) ?? '');
  if (!check.ok) {
    return (
      <main id="main" className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-10">
        <h1 className="text-xl font-semibold">This is not a Solana address</h1>
        <p role="alert" className="max-w-[60ch]">
          {check.reason}
        </p>
        <p>
          <Link href="/" className="text-primary font-medium underline underline-offset-4">
            Enter another address
          </Link>
        </p>
      </main>
    );
  }
  const outcome = await scanLive(
    { address: check.address, cluster },
    { baseUrl: apiBaseUrl(), token: apiToken() },
  );
  if (outcome.kind !== 'ok') {
    return (
      <main id="main" className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-10">
        <ScanProblem problem={outcome} address={check.address} cluster={cluster} />
      </main>
    );
  }
  const { report, mode } = outcome;
  return (
    <ReportView
      report={report}
      mode={mode}
      eyebrow={mode === 'live' ? 'Live scan' : 'Scan answered from recorded data'}
      banner={
        mode === 'live' ? (
          <LiveDataBanner cluster={report.target.cluster} slot={report.slot} />
        ) : (
          <DataModeBanner cluster={report.target.cluster} slot={report.slot} />
        )
      }
    />
  );
}
