import Link from 'next/link';
import { AddressInput } from '@/components/domain/AddressInput';
import { apiBaseUrl } from '@/lib/api';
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
  const liveEnabled = apiBaseUrl() !== undefined;
  const examples = listExamples();
  const lab = loadRecordedLab().data;
  const legacyLimit = lab.fits[0]?.rows[0]?.legacy.limit;
  const hero = findExample('token-2022-mint') ?? examples[0];
  const recordedPaths = Object.fromEntries(
    examples.map((example) => [example.report.target.address, `/scan/${example.id}`]),
  );

  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-14">
      <div className="grid items-start gap-14 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-8 lg:pt-6">
          <p className="text-primary -mb-4 font-medium">Post-quantum readiness for Solana</p>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">
            Know which keys control your Solana program or token
          </h1>
          <p className="text-muted max-w-[60ch] text-lg">
            Lodemap is a post-quantum readiness scanner. It reads on-chain data, finds the Ed25519
            authorities that control value or code, scores how each one is protected, and writes a
            migration plan. Every score links to its evidence.
          </p>
          <AddressInput recordedPaths={recordedPaths} liveEnabled={liveEnabled} />
          <nav aria-label="Recorded example reports" className="-mt-2">
            <p className="text-muted mb-2 text-sm">No address at hand? Open a recorded report:</p>
            <ul className="flex flex-wrap gap-2">
              {examples.slice(0, 3).map((example) => (
                <li key={example.id}>
                  <Link
                    href={`/scan/${example.id}`}
                    className="border-line-strong hover:bg-panel inline-flex min-h-11 items-center rounded border px-3 text-sm sm:min-h-8"
                  >
                    {example.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="text-muted text-sm">
            {liveEnabled
              ? 'Scans run on the server through the Lodemap API, read-only. The recorded reports below are real mainnet-beta responses replayed offline.'
              : 'This server has no Lodemap API configured, so live scans are off. Open one of the recorded reports below, all taken from real mainnet-beta responses.'}
          </p>
        </div>

        {hero ? (
          <div className="flex flex-col gap-3">
            <AuthorityMapView
              target={hero.report.target}
              findings={hero.report.findings}
              title="Recorded example"
            />
            <p className="text-sm">
              {hero.title}.{' '}
              <Link
                href={`/scan/${hero.id}`}
                className="text-primary font-medium underline underline-offset-4"
              >
                Open the report
              </Link>
            </p>
          </div>
        ) : null}
      </div>

      <section aria-labelledby="why-title" className="border-line mt-24 border-t pt-10">
        <h2 id="why-title" className="text-xl font-semibold">
          Why this matters now
        </h2>
        <div className="mt-6 grid max-w-5xl gap-x-12 gap-y-6 text-sm md:grid-cols-3">
          <p className="max-w-[44ch]">
            <strong className="block font-semibold">There is a plan, and it is opt-in.</strong>
            <span className="text-muted">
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
          <p className="max-w-[44ch]">
            <strong className="block font-semibold">An address is already a public key.</strong>
            <span className="text-muted">
              A Solana address is an Ed25519 public key, so asking whether a key is exposed has no
              useful answer. The useful question is what a key controls, and how it is protected.
            </span>
          </p>
          <p className="max-w-[44ch]">
            <strong className="block font-semibold">Nothing is broken today.</strong>
            <span className="text-muted">
              No quantum computer is known to break Ed25519 now. Lodemap ranks what to review first,
              so migration can be planned and not rushed.
            </span>
          </p>
        </div>
      </section>

      <section aria-labelledby="examples-title" className="border-line mt-16 border-t pt-10">
        <h2 id="examples-title" className="text-xl font-semibold">
          Recorded reports
        </h2>
        <p className="text-muted mt-2 max-w-[64ch] text-sm">
          Real accounts, read from mainnet-beta on 12 to 14 December 2026 and replayed offline.
          Accounts are described by address and facts only.
        </p>
        <ul className="divide-line mt-6 divide-y">
          {examples.map((example) => {
            const { top } = summarize(example.report.findings);
            const keys = keyStats(example.report);
            return (
              <li key={example.id}>
                <Link
                  href={`/scan/${example.id}`}
                  className="hover:bg-panel grid gap-x-8 gap-y-2 px-2 py-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_9.5rem] md:items-center"
                >
                  <span>
                    <span className="block font-medium">{example.title}</span>
                    <span className="text-muted block text-sm">
                      {TARGET_KIND_LABELS[example.report.target.kind]},{' '}
                      <span className="font-mono" title={example.report.target.address}>
                        {shortAddress(example.report.target.address)}
                      </span>
                    </span>
                  </span>
                  <span className="text-sm">
                    <span className="text-muted block">
                      {example.report.findings.length}{' '}
                      {example.report.findings.length === 1 ? 'finding' : 'findings'}
                      {keys.ed25519Keys > 0
                        ? `, ${String(keys.ed25519Keys)} distinct Ed25519 ${keys.ed25519Keys === 1 ? 'key' : 'keys'}`
                        : ''}
                      {keys.programDerived > 0
                        ? `, ${String(keys.programDerived)} program-derived`
                        : ''}
                    </span>
                    {top ? (
                      <span className="block">
                        {ROLE_LABELS[top.authority.role]},{' '}
                        {describeControl(top.authority.control).toLowerCase()}
                      </span>
                    ) : null}
                  </span>
                  <span>{top ? <RiskBadge scoreBp={top.score} /> : null}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {legacyLimit === undefined ? null : (
        <SizeHighlights rows={lab.sizes} legacyLimit={legacyLimit} />
      )}
      <section aria-labelledby="how-title" className="border-line mt-16 border-t pt-10">
        <h2 id="how-title" className="text-xl font-semibold">
          How a scan works
        </h2>
        <ol className="mt-6 grid max-w-5xl gap-x-10 gap-y-6 text-sm md:grid-cols-2">
          {STEPS.map((step) => (
            <li key={step.name} className="max-w-[52ch]">
              <strong className="block font-semibold">{step.name}</strong>
              <span className="text-muted">{step.text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm">
          Signature sizes and transaction fit are measured separately in the{' '}
          <Link href="/lab" className="text-primary font-medium underline underline-offset-4">
            PQ lab
          </Link>
          . The scoring formula is on the{' '}
          <Link href="/method" className="text-primary font-medium underline underline-offset-4">
            method page
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="scope-title" className="border-line mt-16 border-t pt-10">
        <h2 id="scope-title" className="text-xl font-semibold">
          What it does and does not do
        </h2>
        <dl className="mt-6 grid max-w-4xl gap-x-12 gap-y-6 text-sm md:grid-cols-2">
          <div>
            <dt className="font-semibold">It does</dt>
            <dd className="text-muted mt-1 max-w-[56ch]">
              Read accounts through read-only RPC calls, classify each authority, and score it with
              a published integer formula. Each finding is labelled observed or heuristic.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">It does not</dt>
            <dd className="text-muted mt-1 max-w-[56ch]">
              Sign or send transactions, ask for keys, or claim that a quantum computer can break
              Ed25519 today. It does not claim compatibility with the PQ Key Registry, whose
              specification is not final.
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
