import Link from 'next/link';
import { PageShell } from '@/components/domain/PageShell';

export default function NotFound() {
  return (
    <PageShell contentClassName="max-w-3xl gap-3">
      <h1 className="text-2xl font-semibold">Report not found</h1>
      <p className="text-muted-foreground mt-3 max-w-[60ch]">
        No recorded report exists at this address. Live scans are not available yet.
      </p>
      <p className="mt-6">
        <Link href="/" className="text-primary font-medium underline underline-offset-4">
          Back to the scan page
        </Link>
      </p>
    </PageShell>
  );
}
