import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-24">
      <h1 className="text-2xl font-semibold">Report not found</h1>
      <p className="text-muted mt-3 max-w-[60ch]">
        No recorded report exists at this address. Live scans are not available yet.
      </p>
      <p className="mt-6">
        <Link href="/" className="text-primary font-medium underline underline-offset-4">
          Back to the scan page
        </Link>
      </p>
    </main>
  );
}
