import Link from 'next/link';
import { PageShell } from '@/components/domain/PageShell';
import { ScoreCalculator } from '@/components/domain/ScoreCalculator';
import { RiskBadge } from '@/components/domain/RiskBadge';
import { findExample } from '@/lib/examples';
import { ROLE_LABELS, VALUE_INPUT_LABELS } from '@/lib/labels';
import { SOURCES, repoPath } from '@/lib/links';
import {
  ELEVATED_FROM_BP,
  HIGH_FROM_BP,
  formatPercent,
  formatScore,
  recomputeScore,
} from '@/lib/risk';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Method',
  description:
    'How Lodemap scores an authority, what the labels mean, and how the numbers are checked.',
};

export default function MethodPage() {
  const example = findExample('token-mint-multisig');
  const finding = example?.report.findings[0];

  return (
    <PageShell
      contentClassName="gap-14"
      contents={[
        { id: 'formula-title', label: 'The formula' },
        ...(finding ? [{ id: 'example-title', label: 'Worked example' }] : []),
        { id: 'try-title', label: 'Try the formula' },
        { id: 'levels-title', label: 'Levels and labels' },
        { id: 'crypto-title', label: 'How numbers are checked' },
        { id: 'sources-title', label: 'Sources' },
      ]}
    >
      <header className="flex max-w-[68ch] flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Method</h1>
        <p className="text-muted-foreground text-lg">
          A score ranks authorities for review. It does not predict an attack, and no quantum
          computer is known to break Ed25519 today.
        </p>
      </header>
      <div className="grid gap-14 xl:grid-cols-2 xl:gap-12">
        <section aria-labelledby="formula-title" className="flex flex-col gap-4">
          <h2 id="formula-title" className="text-xl font-semibold">
            The formula
          </h2>
          <p className="max-w-[68ch]">
            Each authority gets one score from three factors. All values are integers in basis
            points, where 10,000 means 1.0. The division rounds down. There is no floating point,
            clock or randomness, so the same input gives the same score on every machine.
          </p>
          <p className="border-line bg-panel max-w-fit overflow-x-auto rounded border px-4 py-3 font-mono text-sm">
            score = role_weight × control_factor × value_factor ÷ 10,000²
          </p>
          <dl className="grid max-w-[68ch] gap-x-8 gap-y-4 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="font-semibold">Role weight</dt>
            <dd className="text-muted-foreground">
              How much damage a compromised key can do in that role. An upgrade authority can
              replace a program&apos;s code. A freeze authority cannot take funds. These weights are
              judgement calls, not measurements.
            </dd>
            <dt className="font-semibold">Control factor</dt>
            <dd className="text-muted-foreground">
              How directly one Ed25519 key controls the authority. A program-derived address has no
              private key, but control passes to a program, so it is scored as indirect risk and
              never as safe. A multisig of Ed25519 keys is still Ed25519.
            </dd>
            <dt className="font-semibold">Value factor</dt>
            <dd className="text-muted-foreground">
              The balance at stake, when one was read. When the role does not depend on a balance,
              or the balance was not read, the report says so and uses a fixed factor.
            </dd>
          </dl>
          <p className="text-sm">
            Full weight tables and the rationale for each:{' '}
            <a
              href={repoPath('docs/methodology.md')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              docs/methodology.md
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            . A test fails if that table and the code disagree.
          </p>
        </section>

        {finding ? (
          <section aria-labelledby="example-title" className="flex flex-col gap-4">
            <h2 id="example-title" className="text-xl font-semibold">
              A worked example from a recorded report
            </h2>
            <p className="max-w-[68ch]">
              {finding.id}, {ROLE_LABELS[finding.authority.role].toLowerCase()} of a token mint,
              from the report for{' '}
              <span className="font-mono text-sm break-all">{example.report.target.address}</span>.
            </p>
            <div className="border-line bg-panel overflow-x-auto rounded border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Factors of one finding and the score they give
                </caption>
                <thead className="border-line text-muted-foreground border-b">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Factor
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Basis points
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Share
                    </th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {(
                    [
                      ['Role weight', finding.factors.role_weight],
                      ['Control factor', finding.factors.control_factor],
                      ['Value factor', finding.factors.value_factor],
                    ] as const
                  ).map(([label, bp]) => (
                    <tr key={label} className="border-line border-b last:border-b-0">
                      <th scope="row" className="px-4 py-2 text-left font-sans font-normal">
                        {label}
                      </th>
                      <td className="px-4 py-2 text-right">{bp.toLocaleString('en-US')}</td>
                      <td className="px-4 py-2 text-right">{formatPercent(bp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm">
              {finding.factors.role_weight.toLocaleString('en-US')} ×{' '}
              {finding.factors.control_factor.toLocaleString('en-US')} ×{' '}
              {finding.factors.value_factor.toLocaleString('en-US')} ÷ 10,000² ={' '}
              <span className="font-mono">
                {recomputeScore(
                  finding.factors.role_weight,
                  finding.factors.control_factor,
                  finding.factors.value_factor,
                ).toLocaleString('en-US')}
              </span>{' '}
              basis points, which is <span className="font-mono">{formatScore(finding.score)}</span>{' '}
              on the display scale. <RiskBadge scoreBp={finding.score} />
            </p>
            <p className="text-muted-foreground max-w-[68ch] text-sm">
              {VALUE_INPUT_LABELS[finding.factors.value_input]}
            </p>
          </section>
        ) : null}
      </div>

      <section aria-labelledby="try-title" className="flex flex-col gap-4">
        <h2 id="try-title" className="text-xl font-semibold">
          Try the formula
        </h2>
        <p className="max-w-[68ch]">
          Change the role, the control or the balance and watch the score move. Every choice is a
          value the engine can produce, and the arithmetic is the same integer calculation the
          reports use. The weights are judgement calls, not measurements.
        </p>
        <div className="max-w-4xl">
          <ScoreCalculator />
        </div>
      </section>
      <div className="grid gap-14 xl:grid-cols-2 xl:gap-12">
        <section aria-labelledby="levels-title" className="flex flex-col gap-3">
          <h2 id="levels-title" className="text-xl font-semibold">
            Levels and labels
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5">
            <li>
              <strong>High</strong> from {formatScore(HIGH_FROM_BP)}. <strong>Elevated</strong> from{' '}
              {formatScore(ELEVATED_FROM_BP)}. <strong>Low</strong> above zero. The same thresholds
              set the SARIF levels of the command-line tool.
            </li>
            <li>
              <strong>Observed</strong> means the fact was read directly from on-chain data.{' '}
              <strong>Heuristic</strong> means it was inferred, and it is never shown as confirmed.
            </li>
            <li>
              A value that was not measured is shown as unavailable, with the reason. Nothing is
              estimated to fill a gap.
            </li>
          </ul>
        </section>

        <section aria-labelledby="crypto-title" className="flex flex-col gap-3">
          <h2 id="crypto-title" className="text-xl font-semibold">
            How the cryptographic numbers are checked
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5">
            <li>
              Lodemap implements no cryptographic primitive. It uses reviewed libraries, listed with
              their versions on the{' '}
              <Link href="/lab" className="text-primary underline underline-offset-4">
                PQ lab
              </Link>{' '}
              page.
            </li>
            <li>
              Sizes come from generating real keys and signatures, then verifying them and checking
              that a tampered message fails. Each size is compared with the value its standard
              fixes.
            </li>
            <li>
              Implementations are checked against known-answer vectors (NIST ACVP key generation and
              RFC 8032), and two independent ML-DSA implementations produce the same public key from
              the same seed and verify each other&apos;s signatures. The ML-DSA library used for
              sizes states that it has not been independently audited, and Falcon-512 is a draft
              standard.
            </li>
            <li>
              No public wire format exists for post-quantum signatures or keys on Solana.
              Transaction-fit results are therefore shown under three labelled assumptions and never
              as a statement that a transaction is valid.
            </li>
          </ul>
        </section>
      </div>

      <section aria-labelledby="sources-title" className="flex flex-col gap-3">
        <h2 id="sources-title" className="text-xl font-semibold">
          Sources
        </h2>
        <ul className="flex max-w-[68ch] flex-col gap-3 text-sm">
          {SOURCES.map((source) => (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                {source.name}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <span className="text-muted-foreground block">{source.supports}</span>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground max-w-[68ch] text-sm">
          Every source is recorded with the date it was read in{' '}
          <a
            href={repoPath('docs/sources.md')}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            docs/sources.md
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </p>
      </section>
    </PageShell>
  );
}
