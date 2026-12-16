import { CommandPanel } from '@/components/domain/CommandPanel';
import { CopyButton } from '@/components/domain/CopyButton';
import { EvidenceProvider } from '@/components/domain/EvidenceProvider';
import { ExportMenu } from '@/components/domain/ExportMenu';
import { KpiStrip } from '@/components/domain/KpiStrip';
import { LimitationsPanel } from '@/components/domain/LimitationsPanel';
import { Panel } from '@/components/domain/Panel';
import { PlanList } from '@/components/domain/PlanList';
import { ReportMeta } from '@/components/domain/ReportMeta';
import { ReportWorkspace } from '@/components/domain/ReportWorkspace';
import { Verdict } from '@/components/domain/Verdict';
import { SignatureDependencies } from '@/components/domain/SignatureDependencies';
import { Button } from '@/components/ui/button';
import { explorerAddressUrl } from '@/lib/explorer';
import { keyStats } from '@/lib/report-stats';
import type { DataMode } from '@/components/domain/ReportMeta';
import type { Report } from '@/lib/generated/report';
import type { CommandData } from '@/lib/page-context';
import type { ReactNode } from 'react';
interface ReportViewProps {
  /** What the scan bar needs, loaded by the page on the server. */
  readonly command: CommandData;
  /** Smallest measured post-quantum signature, loaded by the page. `null` when unavailable. */
  readonly smallestPq: { readonly name: string; readonly bytes: number } | null;
  readonly report: Report;
  readonly mode: DataMode;
  /** The data-mode banner for this page. Recorded and live pages use different ones. */
  readonly banner: ReactNode;
  /** A short line above the address, for example what kind of account it is. */
  readonly eyebrow: string;
  /** One sentence on what to look at. Shown for recorded examples only. */
  readonly lookAt?: string | undefined;
  /** Path of this page when each finding has a page of its own. Recorded reports only. */
  readonly findingBasePath?: string | undefined;
}

/** The whole report as a dashboard: scan bar, key figures, filters, map, findings, plan, limits. */
export function ReportView({
  command,
  smallestPq,
  report,
  mode,
  banner,
  eyebrow,
  lookAt,
  findingBasePath,
}: ReportViewProps) {
  const keys = keyStats(report);
  const explorer = explorerAddressUrl(report.target.address, report.target.cluster);
  return (
    <EvidenceProvider
      findings={report.findings}
      formulaVersion={report.formula_version}
      findingBasePath={findingBasePath}
    >
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-3 sm:px-4"
      >
        {banner}
        <CommandPanel data={command} compact />
        <Panel>
          <p className="text-muted-foreground text-sm">{eyebrow}</p>
          <h1 className="font-mono text-lg font-semibold break-all sm:text-2xl">
            {report.target.address}
          </h1>
          <ReportMeta
            cluster={report.target.cluster}
            mode={mode}
            slot={report.slot}
            formulaVersion={report.formula_version}
          />
          <div className="no-print flex flex-wrap items-center gap-2">
            <CopyButton value={report.target.address} label="Copy address" />
            {explorer ? (
              <Button asChild variant="outline" size="sm" className="h-9 sm:h-7">
                <a href={explorer} target="_blank" rel="noopener noreferrer">
                  View on Solana Explorer
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </Button>
            ) : null}
          </div>
          <Verdict findings={report.findings} />
          <KeySummary keys={keys} />
          {lookAt ? <p className="text-muted-foreground max-w-[80ch] text-sm">{lookAt}</p> : null}
        </Panel>
        <KpiStrip
          findings={report.findings}
          keys={keys}
          smallestPq={smallestPq}
          slot={report.slot}
          cluster={report.target.cluster}
          mode={mode}
        />
        <ReportWorkspace target={report.target} findings={report.findings} />
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-3 lg:col-span-2">
            <Panel>
              <section aria-labelledby="plan-title" className="flex flex-col gap-4">
                <h2 id="plan-title" className="text-lg font-semibold">
                  Migration plan
                </h2>
                <PlanList steps={report.plan} />
              </section>
            </Panel>
            {report.signature_dependencies.length > 0 ? (
              <Panel>
                <SignatureDependencies
                  dependencies={report.signature_dependencies}
                  cluster={report.target.cluster}
                />
              </Panel>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <Panel>
              <ExportMenu
                address={report.target.address}
                cluster={report.target.cluster}
                reportJson={JSON.stringify(report, null, 2)}
                liveDownloads={mode === 'live'}
              />
            </Panel>
            <Panel>
              <LimitationsPanel limitations={report.limitations} />
            </Panel>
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
