import Link from 'next/link';
import { PageShell } from '@/components/domain/PageShell';
import { LiveDataBanner } from '@/components/domain/LiveDataBanner';
import { DataModeBanner } from '@/components/domain/DataModeBanner';
import { ReportView } from '@/components/domain/ReportView';
import { loadCommandData, loadSmallestPq } from '@/lib/page-context';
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
      <PageShell contentClassName="max-w-3xl gap-4">
        <h1 className="text-xl font-semibold">This is not a Solana address</h1>
        <p role="alert" className="max-w-[60ch]">
          {check.reason}
        </p>
        <p>
          <Link href="/" className="text-primary font-medium underline underline-offset-4">
            Enter another address
          </Link>
        </p>
      </PageShell>
    );
  }
  const outcome = await scanLive(
    { address: check.address, cluster },
    { baseUrl: apiBaseUrl(), token: apiToken() },
  );
  if (outcome.kind !== 'ok') {
    return (
      <PageShell contentClassName="max-w-3xl gap-4">
        <ScanProblem problem={outcome} address={check.address} cluster={cluster} />
      </PageShell>
    );
  }
  const { report, mode } = outcome;
  return (
    <ReportView
      command={loadCommandData()}
      smallestPq={loadSmallestPq()}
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
