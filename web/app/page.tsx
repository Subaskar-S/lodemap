import Link from 'next/link';
import { HomeHero } from '@/components/domain/HomeHero';
import { MapReadingNote } from '@/components/domain/MapReadingNote';
import { Panel } from '@/components/domain/Panel';
import { Verdict } from '@/components/domain/Verdict';
import { UseCases } from '@/components/domain/UseCases';
import { loadCommandData } from '@/lib/page-context';
import { AuthorityMapView } from '@/components/domain/AuthorityMapView';
import { RiskBadge } from '@/components/domain/RiskBadge';
import { shortAddress } from '@/lib/address';
import { findExample, listExamples } from '@/lib/examples';
import { ROLE_LABELS, TARGET_KIND_LABELS, describeControl } from '@/lib/labels';
import { keyStats } from '@/lib/report-stats';
import { summarize } from '@/lib/summary';
import { SizeHighlights } from '@/components/domain/SizeHighlights';
import { loadRecordedLab } from '@/lib/pq-lab-data';

const ANZA_POST = 'https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era';

const STEPS = [
  {
    name: 'Read',
    text: 'Read-only RPC calls fetch the account and the accounts that control it. No transaction is signed or sent.',
  },
  {
    name: 'Classify',
    text: 'Each authority is a single key, a multisig, a program-derived address, a program, immutable, or unknown. Unknown is never treated as safe.',
  },
  {
    name: 'Score',
    text: 'An integer formula combines the role, the control and the value. Every factor is shown, so you can recompute the score by hand.',
  },
  {
    name: 'Plan',
    text: 'Each finding gets a migration step with its evidence. Registry wording stays cautious because its specification is not final.',
  },
] as const;

export default function HomePage() {
  const examples = listExamples();
  const lab = loadRecordedLab().data;
  const legacyLimit = lab.fits[0]?.rows[0]?.legacy.limit;
  const v1Limit = lab.fits[0]?.rows[0]?.v1.limit;
  const hero = findExample('token-2022-mint') ?? examples[0];
  return (
    <main id="main" className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-3 sm:px-4">
      <HomeHero data={loadCommandData()} />
      <div className="grid gap-3 xl:grid-cols-12">
        {hero ? (
          <Panel className="min-w-0 xl:col-span-7">
            <h2 className="text-base font-semibold">What a result looks like (recorded example)</h2>
            <Verdict findings={hero.report.findings} />
            <MapReadingNote />
            <div className="mx-auto w-full max-w-[600px]">
              <AuthorityMapView
                target={hero.report.target}
                findings={hero.report.findings}
                title="Recorded example"
                showTitle={false}
              />
            </div>
            <p className="text-sm">
              {hero.title}.{' '}
              <Link
                href={`/scan/${hero.id}`}
                className="text-primary font-medium underline underline-offset-4"
              >
                Open the report
              </Link>
            </p>
          </Panel>
        ) : null}
        <Panel className="min-w-0 xl:col-span-5">
          <section aria-labelledby="examples-title" className="flex flex-1 flex-col gap-3">
            <h2 id="examples-title" className="text-base font-semibold">
              Open a recorded report
            </h2>
            <p className="text-muted-foreground text-sm">
              Real accounts, read from mainnet-beta on 12 to 14 December 2026 and replayed offline.
              Accounts are described by address and facts only.
            </p>
            <ul className="divide-border flex flex-1 flex-col divide-y">
              {examples.map((example) => {
                const { top } = summarize(example.report.findings);
                const keys = keyStats(example.report);
                return (
                  <li key={example.id} className="flex flex-1">
                    <Link
                      href={`/scan/${example.id}`}
                      className="hover:bg-muted hover:border-primary active:bg-accent flex w-full flex-col justify-center gap-1 border-l-2 border-transparent px-2 py-3"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="font-medium">{example.title}</span>
                        {top ? <RiskBadge scoreBp={top.score} /> : null}
                      </span>
                      <span className="text-muted-foreground text-sm">
                        {TARGET_KIND_LABELS[example.report.target.kind]},{' '}
                        <span className="font-mono" title={example.report.target.address}>
                          {shortAddress(example.report.target.address)}
                        </span>
                        . {example.report.findings.length}{' '}
                        {example.report.findings.length === 1 ? 'finding' : 'findings'}
                        {keys.ed25519Keys > 0
                          ? `, ${String(keys.ed25519Keys)} distinct Ed25519 ${keys.ed25519Keys === 1 ? 'key' : 'keys'}`
                          : ''}
                        {keys.programDerived > 0
                          ? `, ${String(keys.programDerived)} program-derived`
                          : ''}
                        {top
                          ? `. ${ROLE_LABELS[top.authority.role]}, ${describeControl(top.authority.control).toLowerCase()}`
                          : ''}
                        .
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </Panel>
      </div>
      {legacyLimit === undefined ? null : (
        <Panel>
          <SizeHighlights rows={lab.sizes} legacyLimit={legacyLimit} v1Limit={v1Limit} />
          <p className="text-sm">
            <Link href="/lab" className="text-primary font-medium underline underline-offset-4">
              Open the PQ lab
            </Link>{' '}
            to compare schemes and check whether each one fits a transaction.
          </p>
        </Panel>
      )}
      <Panel>
        <UseCases />
      </Panel>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel>
          <section aria-labelledby="why-title" className="flex flex-col gap-3">
            <h2 id="why-title" className="text-lg font-semibold">
              Why this matters now
            </h2>
            <p className="text-sm">
              <strong className="block font-semibold">There is a plan, and it is opt-in.</strong>
              <span className="text-muted-foreground">
                Anza describes a first phase of post-quantum protection through a PQ Key Registry,
                with a target of 31 March 2027. The specification is not final.{' '}
                <a
                  href={ANZA_POST}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline underline-offset-4"
                >
                  Anza, 3 December 2026
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </span>
            </p>
            <p className="text-sm">
              <strong className="block font-semibold">An address is already a public key.</strong>
              <span className="text-muted-foreground">
                A Solana address is an Ed25519 public key, so asking whether a key is exposed has no
                useful answer. The useful question is what a key controls, and how it is protected.
              </span>
            </p>
            <p className="text-sm">
              <strong className="block font-semibold">Nothing is broken today.</strong>
              <span className="text-muted-foreground">
                No quantum computer is known to break Ed25519 now. Lodemap ranks what to review
                first, so migration can be planned and not rushed.
              </span>
            </p>
          </section>
        </Panel>
        <Panel>
          <section aria-labelledby="how-title" className="flex flex-col gap-3">
            <h2 id="how-title" className="text-lg font-semibold">
              How a scan works
            </h2>
            <ol className="flex flex-col gap-3 text-sm">
              {STEPS.map((step, index) => (
                <li key={step.name} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="bg-primary/15 text-primary flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold"
                  >
                    {index + 1}
                  </span>
                  <span>
                    <strong className="block font-semibold">{step.name}</strong>
                    <span className="text-muted-foreground">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="text-sm">
              Signature sizes and transaction fit are measured separately in the{' '}
              <Link href="/lab" className="text-primary font-medium underline underline-offset-4">
                PQ lab
              </Link>
              . The scoring formula is on the{' '}
              <Link
                href="/method"
                className="text-primary font-medium underline underline-offset-4"
              >
                method page
              </Link>
              .
            </p>
          </section>
        </Panel>
      </div>
      <Panel>
        <section aria-labelledby="scope-title" className="flex flex-col gap-3">
          <h2 id="scope-title" className="text-lg font-semibold">
            What it does and does not do
          </h2>
          <dl className="grid gap-x-12 gap-y-4 text-sm md:grid-cols-2">
            <div>
              <dt className="font-semibold">It does</dt>
              <dd className="text-muted-foreground mt-1 max-w-[56ch]">
                Read accounts through read-only RPC calls, classify each authority, and score it
                with a published integer formula. Each finding is labelled observed or heuristic.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">It does not</dt>
              <dd className="text-muted-foreground mt-1 max-w-[56ch]">
                Sign or send transactions, ask for keys, or claim that a quantum computer can break
                Ed25519 today. It does not claim compatibility with the PQ Key Registry, whose
                specification is not final.
              </dd>
            </div>
          </dl>
        </section>
      </Panel>
    </main>
  );
}
