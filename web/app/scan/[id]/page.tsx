import { notFound } from 'next/navigation';
import { AuthorityMap } from '@/components/domain/AuthorityMap';
import { CopyButton } from '@/components/domain/CopyButton';
import { DataModeBanner } from '@/components/domain/DataModeBanner';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { FindingsTable } from '@/components/domain/FindingsTable';
import { LimitationsPanel } from '@/components/domain/LimitationsPanel';
import { PlanList } from '@/components/domain/PlanList';
import { ReportMeta } from '@/components/domain/ReportMeta';
import { RiskBadge, riskLabel } from '@/components/domain/RiskBadge';
import { SignatureDependencies } from '@/components/domain/SignatureDependencies';
import { findExample, listExamples } from '@/lib/examples';
import { explorerAddressUrl } from '@/lib/explorer';
import { ROLE_LABELS, describeControl } from '@/lib/labels';
import { keyStats } from '@/lib/report-stats';
import { summarize } from '@/lib/summary';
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
  const { counts, top } = summarize(report.findings);
  const keys = keyStats(report);
  const explorer = explorerAddressUrl(report.target.address, report.target.cluster);

  return (
    <EvidenceProvider findings={report.findings} formulaVersion={report.formula_version}>
      <main id="main" className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10">
        <DataModeBanner
          cluster={report.target.cluster}
          slot={report.slot}
          recordedOn={example.recordedOn}
        />

        <header className="flex flex-col gap-3">
          <p className="text-muted text-sm">{example.title}</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            <span className="font-mono text-lg break-all sm:text-2xl">{report.target.address}</span>
          </h1>
          <ReportMeta
            cluster={report.target.cluster}
            mode="recorded"
            slot={report.slot}
            formulaVersion={report.formula_version}
          />
          <div className="no-print flex flex-wrap items-center gap-3">
            <CopyButton value={report.target.address} label="Copy address" />
            {explorer ? (
              <a
                href={explorer}
                target="_blank"
                rel="noopener noreferrer"
                className="border-line-strong hover:bg-bg inline-flex min-h-8 items-center rounded border px-2 text-xs"
              >
                View on Solana Explorer
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        </header>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_28rem]">
          <div className="flex min-w-0 flex-col gap-12">
            <section aria-labelledby="summary-title" className="flex flex-col gap-3">
              <h2 id="summary-title" className="text-lg font-semibold">
                Summary
              </h2>
              {top ? (
                <>
                  <p className="max-w-[60ch] text-lg">
                    Highest finding: {ROLE_LABELS[top.authority.role].toLowerCase()},{' '}
                    {describeControl(top.authority.control).toLowerCase()}.
                  </p>
                  <p>
                    <RiskBadge scoreBp={top.score} />
                  </p>
                </>
              ) : (
                <p className="max-w-[60ch] text-lg">No authority was found in this scan.</p>
              )}
              <p className="text-muted text-sm">
                {report.findings.length} {report.findings.length === 1 ? 'finding' : 'findings'}:{' '}
                {counts.high} {riskLabel('high').toLowerCase()}, {counts.elevated}{' '}
                {riskLabel('elevated').toLowerCase()}, {counts.low} {riskLabel('low').toLowerCase()}
                .
              </p>
              <KeySummary keys={keys} />
              <p className="text-muted max-w-[60ch] text-sm">{example.lookAt}</p>
            </section>

            <section aria-labelledby="findings-title" className="flex flex-col gap-4">
              <h2 id="findings-title" className="text-lg font-semibold">
                Findings
              </h2>
              <FindingsTable findings={report.findings} />
            </section>

            {report.signature_dependencies.length > 0 ? (
              <SignatureDependencies
                dependencies={report.signature_dependencies}
                cluster={report.target.cluster}
              />
            ) : null}

            <section aria-labelledby="plan-title" className="flex flex-col gap-5">
              <h2 id="plan-title" className="text-lg font-semibold">
                Migration plan
              </h2>
              <PlanList steps={report.plan} />
            </section>
          </div>

          <div className="flex flex-col gap-8 lg:pt-1">
            <AuthorityMap target={report.target} findings={report.findings} />
            <LimitationsPanel limitations={report.limitations} />
          </div>
        </div>
      </main>
    </EvidenceProvider>
  );
}

function KeySummary({ keys }: { readonly keys: ReturnType<typeof keyStats> }) {
  if (keys.ed25519Keys === 0 && keys.programDerived === 0) return null;
  return (
    <p className="max-w-[60ch] text-sm">
      {keys.ed25519Keys > 0 ? (
        <>
          <span className="font-mono font-semibold tabular-nums">{keys.ed25519Keys}</span> distinct{' '}
          {keys.ed25519Keys === 1 ? 'Ed25519 key' : 'Ed25519 keys'}{' '}
          {keys.ed25519Keys === 1 ? 'sits' : 'sit'} behind{' '}
          <span className="font-mono font-semibold tabular-nums">{keys.authoritiesWithKeys}</span>{' '}
          {keys.authoritiesWithKeys === 1 ? 'authority' : 'authorities'}, by the curve check.{' '}
        </>
      ) : null}
      {keys.programDerived > 0 ? (
        <>
          <span className="font-mono font-semibold tabular-nums">{keys.programDerived}</span>{' '}
          {keys.programDerived === 1 ? 'authority is' : 'authorities are'} program-derived: no
          private key exists, so control passes to a program.
        </>
      ) : null}
    </p>
  );
}
