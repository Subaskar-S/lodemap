import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/domain/PageShell';
import { DataModeBanner } from '@/components/domain/DataModeBanner';
import { FindingDetail } from '@/components/domain/FindingDetail';
import { PlanList } from '@/components/domain/PlanList';
import { findExample, listExamples } from '@/lib/examples';
import { ROLE_LABELS } from '@/lib/labels';
import type { Metadata } from 'next';

interface PageProps {
  readonly params: Promise<{ id: string; findingId: string }>;
}

export function generateStaticParams() {
  return listExamples().flatMap((example) =>
    example.report.findings.map((finding) => ({ id: example.id, findingId: finding.id })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id, findingId } = await params;
  const finding = findExample(id)?.report.findings.find((item) => item.id === findingId);
  return { title: finding ? `${finding.id}, ${ROLE_LABELS[finding.authority.role]}` : 'Not found' };
}

/** One finding of a recorded report on its own page, so it can be linked and cited. */
export default async function FindingPage({ params }: PageProps) {
  const { id, findingId } = await params;
  const example = findExample(id);
  const finding = example?.report.findings.find((item) => item.id === findingId);
  if (!example || !finding) notFound();
  const { report } = example;
  const steps = report.plan.filter((step) => step.finding_id === finding.id);
  return (
    <PageShell contentClassName="max-w-3xl gap-10">
      <DataModeBanner
        cluster={report.target.cluster}
        slot={report.slot}
        recordedOn={example.recordedOn}
      />
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link
          href={`/scan/${example.id}`}
          className="text-primary font-medium underline underline-offset-4"
        >
          Back to the report for {example.title.toLowerCase()}
        </Link>
      </nav>
      <FindingDetail
        finding={finding}
        formulaVersion={report.formula_version}
        titleId="finding-title"
        titleLevel="h1"
      />
      <section aria-labelledby="finding-plan" className="flex flex-col gap-5">
        <h2 id="finding-plan" className="text-lg font-semibold">
          Migration plan for this finding
        </h2>
        <PlanList steps={steps} />
      </section>
    </PageShell>
  );
}
