import Link from 'next/link';
import { PageShell } from '@/components/domain/PageShell';
import { REPO_URL, repoPath } from '@/lib/links';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description: 'Scope, limits, status and licence of Lodemap.',
};

const COVERED = [
  'Upgradeable programs, with an optional check for signature dependencies',
  'Token and Token-2022 mints',
  'Stake accounts',
  'SPL Token multisigs',
  'System wallets',
] as const;

const LIMITS = [
  'It reads on-chain data only. Off-chain key storage, hardware wallets, custody and operational controls are not visible.',
  'Other accounts are reported as unrecognised and never guessed. Squads multisigs are recorded but not scanned yet.',
  'Signers of a multisig are classified by the Ed25519 curve check only. Their accounts are not read.',
  'No USD value is shown, because prices are not read. Token decimals are not read yet.',
  'Timelocks, key age and key activity are not assessed.',
  'A program-derived authority is flagged unresolved. Lodemap does not find the program that controls it.',
  'Signature-dependency checks use a sample of recent transactions and a byte-pattern search. They show where to look and never confirm or rule out a dependency.',
  'No public wire format exists for post-quantum signatures or keys on Solana, so transaction fit is shown under labelled models.',
] as const;

const STATUS = [
  [
    'Working',
    'Command-line scanner, scoring, JSON, Markdown, HTML, SARIF and CBOM reports, the PQ lab, and the website with live scans of mainnet-beta and devnet addresses.',
  ],
  [
    'Working, recorded',
    'The sample reports and the PQ lab figures on this website are recordings, and each page says so. A scan you start yourself is read live and is labelled live.',
  ],
  [
    'Ran once on GitHub',
    'The GitHub Action built from source, scanned the example list and uploaded SARIF to code scanning on 16 December 2026, with the public RPC endpoint. It has run once.',
  ],
  [
    'Not built yet',
    'Open access to the hosted API (it needs a token today), a published binary release (build from source today), and scanning of Squads multisigs.',
  ],
] as const;

export default function AboutPage() {
  return (
    <PageShell contentClassName="gap-14">
      <header className="flex max-w-[68ch] flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">About Lodemap</h1>
        <p className="text-muted-foreground text-lg">
          Lodemap is an open-source, read-only post-quantum readiness scanner for Solana. It is a
          scanner and a lab. It is not a wallet, a vault or a token, and it never asks for a key.
        </p>
      </header>
      <div className="flex flex-col gap-14 xl:block xl:columns-2 xl:gap-16">
        <section
          aria-labelledby="status-title"
          className="flex flex-col gap-4 xl:mb-14 xl:break-inside-avoid"
        >
          <h2 id="status-title" className="text-xl font-semibold">
            Status
          </h2>
          <dl className="grid max-w-[68ch] gap-x-8 gap-y-4 text-sm sm:grid-cols-[10rem_1fr]">
            {STATUS.map(([label, text]) => (
              <div key={label} className="contents">
                <dt className="font-semibold">{label}</dt>
                <dd className="text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          aria-labelledby="covered-title"
          className="flex flex-col gap-3 xl:mb-14 xl:break-inside-avoid"
        >
          <h2 id="covered-title" className="text-xl font-semibold">
            What it scans
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-1 pl-5">
            {COVERED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="limits-title" className="flex flex-col gap-3 xl:mb-14">
          <h2 id="limits-title" className="text-xl font-semibold">
            Limits
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5 text-sm">
            {LIMITS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-sm">
            Every report repeats the limits that apply to it. The full list is in{' '}
            <a
              href={repoPath('docs/limitations.md')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              docs/limitations.md
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </section>

        <section
          aria-labelledby="rules-title"
          className="flex flex-col gap-3 xl:mb-14 xl:break-inside-avoid"
        >
          <h2 id="rules-title" className="text-xl font-semibold">
            Rules it keeps
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5 text-sm">
            <li>
              It never shows a number it did not measure or calculate. A missing value is shown as
              unavailable.
            </li>
            <li>Each finding is labelled observed or heuristic.</li>
            <li>
              It does not claim compatibility with the PQ Key Registry. Anza has described it
              publicly, and its specification is not final.
            </li>
            <li>It does not claim that any quantum computer can break Ed25519 today.</li>
            <li>It makes read-only RPC calls. It never signs or sends a transaction.</li>
            <li>
              Results about a specific project are not published by name without consent or a
              disclosure period.
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="open-title"
          className="flex flex-col gap-3 xl:mb-14 xl:break-inside-avoid"
        >
          <h2 id="open-title" className="text-xl font-semibold">
            Source, licence and security
          </h2>
          <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5 text-sm">
            <li>
              Source code:{' '}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                {REPO_URL}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              . Licence: Apache-2.0.
            </li>
            <li>
              Report a vulnerability as described in{' '}
              <a
                href={repoPath('SECURITY.md')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                SECURITY.md
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              .
            </li>
            <li>
              How scores work: the{' '}
              <Link href="/method" className="text-primary underline underline-offset-4">
                method page
              </Link>
              . Signature sizes and fit: the{' '}
              <Link href="/lab" className="text-primary underline underline-offset-4">
                PQ lab
              </Link>
              .
            </li>
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
