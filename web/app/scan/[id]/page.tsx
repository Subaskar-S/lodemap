import { notFound } from 'next/navigation';
import { DataModeBanner } from '@/components/domain/DataModeBanner';
import { ReportView } from '@/components/domain/ReportView';
import { loadCommandData, loadSmallestPq } from '@/lib/page-context';
import { findExample, listExamples } from '@/lib/examples';
import type { Metadata } from 'next';

interface PageProps {
  readonly params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return listExamples().map((example) => ({ id: example.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const example = findExample(id);
  return { title: example ? example.title : 'Report not found' };
}

export default async function ScanPage({ params }: PageProps) {
  const { id } = await params;
  const example = findExample(id);
  if (!example) notFound();
  const { report } = example;
  return (
    <ReportView
      command={loadCommandData()}
      smallestPq={loadSmallestPq()}
      report={report}
      mode="recorded"
      eyebrow={example.title}
      lookAt={example.lookAt}
      findingBasePath={`/scan/${example.id}`}
      banner={
        <DataModeBanner
          cluster={report.target.cluster}
          slot={report.slot}
          recordedOn={example.recordedOn}
        />
      }
    />
  );
}
