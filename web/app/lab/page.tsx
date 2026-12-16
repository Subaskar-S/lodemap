import { PageShell } from '@/components/domain/PageShell';
import { BenchTable } from '@/components/domain/BenchTable';
import { PqLabExplorer } from '@/components/domain/PqLabExplorer';
import { SchemeCards } from '@/components/domain/SchemeCards';
import { SizeTable } from '@/components/domain/SizeTable';
import { loadRecordedLab } from '@/lib/pq-lab-data';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PQ lab',
  description:
    'Measured post-quantum signature sizes, transaction-fit under labelled assumptions, and recorded timings.',
};

export default function LabPage() {
  const { data, recordedOn } = loadRecordedLab();

  return (
    <PageShell
      contentClassName="gap-14"
      contents={[
        { id: 'cards-title', label: 'Schemes at a glance' },
        { id: 'sizes-title', label: 'Measured sizes' },
        { id: 'fit-title', label: 'Transaction fit' },
        { id: 'bench-title', label: 'Timings' },
      ]}
    >
      <header className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
        <div className="flex max-w-[68ch] flex-col gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">PQ lab</h1>
          <p className="text-muted-foreground text-lg">
            How large are post-quantum signatures, and what would they do to a Solana transaction?
            Sizes are measured from real keys. Fit results depend on stated assumptions, because no
            public wire format for post-quantum signatures exists.
          </p>
        </div>
        <div
          role="note"
          className="border-line-strong bg-panel rounded border border-dashed px-4 py-3 text-sm lg:mt-9"
        >
          <strong className="font-semibold">Recorded data.</strong> Produced by{' '}
          <span className="font-mono">lodemap pq lab</span> version {data.tool_version} on{' '}
          {recordedOn}. Nothing on this page is estimated or taken from a vendor.
        </div>
      </header>

      <section aria-labelledby="cards-title" className="flex flex-col gap-4">
        <h2 id="cards-title" className="text-xl font-semibold">
          The schemes at a glance
        </h2>
        <SchemeCards data={data} recordedOn={recordedOn} />
      </section>
      <section aria-labelledby="sizes-title" className="flex flex-col gap-4">
        <h2 id="sizes-title" className="text-xl font-semibold">
          Measured sizes
        </h2>
        <p className="text-muted-foreground max-w-[68ch] text-sm">
          Each row comes from generating a real key, signing a message, verifying it, and checking
          that a tampered message fails. Falcon-512 is a draft standard.
        </p>
        <SizeTable rows={data.sizes} />
      </section>

      <section aria-labelledby="fit-title" className="flex flex-col gap-4">
        <h2 id="fit-title" className="text-xl font-semibold">
          Transaction fit
        </h2>
        <PqLabExplorer data={data} />
      </section>

      <section aria-labelledby="bench-title" className="flex flex-col gap-4">
        <h2 id="bench-title" className="text-xl font-semibold">
          Timings
        </h2>
        {data.bench ? (
          <BenchTable data={data} bench={data.bench} />
        ) : (
          <p className="border-line bg-panel rounded border p-6">
            Timings are unavailable. The recorded run did not include them.
          </p>
        )}
      </section>
    </PageShell>
  );
}
