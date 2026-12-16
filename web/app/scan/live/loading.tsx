import Link from 'next/link';
import { PageShell } from '@/components/domain/PageShell';
import { ScanElapsed } from '@/components/domain/ScanElapsed';
import { SCAN_TIMEOUT_SECONDS } from '@/lib/scan-limits';

/** Shown while the API scans. The scan runs on the server, so there is no per-scanner progress. */
export default function Loading() {
  return (
    <PageShell contentClassName="max-w-3xl gap-6">
      <div role="status" className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">Scanning</h1>
        <p className="text-muted-foreground max-w-[60ch]">
          The API is reading the account and the accounts that control it. A wallet or mint takes a
          few seconds. An upgradeable program can take about 30 seconds. The scan stops after{' '}
          {SCAN_TIMEOUT_SECONDS} seconds.
        </p>
      </div>
      <ScanElapsed limitSeconds={SCAN_TIMEOUT_SECONDS} />
      <div aria-hidden="true" className="flex flex-col gap-3">
        <div className="bg-panel border-line h-8 w-2/3 animate-pulse rounded border" />
        <div className="bg-panel border-line h-24 w-full animate-pulse rounded border" />
        <div className="bg-panel border-line h-24 w-full animate-pulse rounded border" />
      </div>
      <p>
        <Link href="/" className="text-primary font-medium underline underline-offset-4">
          Cancel and go back
        </Link>
      </p>
    </PageShell>
  );
}
