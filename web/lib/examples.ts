import mintMultisig from '@/fixtures/token-mint-multisig.report.json';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import program from '@/fixtures/upgradeable-program.report.json';
import stake from '@/fixtures/stake-account.report.json';
import wallet from '@/fixtures/wallet.report.json';
import { parseReport } from '@/lib/report';
import type { Report } from '@/lib/generated/report';

/** A report recorded from real RPC responses, shown without any network call. */
export interface RecordedExample {
  readonly id: string;
  /** What the account is, in neutral words. Never a judgement of its owner. */
  readonly title: string;
  /** A few words for buttons. */
  readonly shortTitle: string;
  /** One sentence on what to look at in the report. */
  readonly lookAt: string;
  readonly report: Report;
  /** Dates of the recordings, from `fixtures/mainnet/`. */
  readonly recordedOn: string;
}

// Third parties are described by address and facts only (see local handoff, "Third parties").
const EXAMPLES: readonly RecordedExample[] = [
  {
    id: 'token-2022-mint',
    shortTitle: 'Token-2022 mint',
    title: 'Token-2022 mint with extension authorities',
    lookAt:
      'Many authorities share one key here, so moving that one key to a PQ scheme covers all of them.',
    report: parseReport(token2022),
    recordedOn: '12 and 13 Dec 2026',
  },
  {
    id: 'token-mint-multisig',
    shortTitle: 'Mint with multisig',
    title: 'Token mint with multisig authorities',
    lookAt:
      'Mint and freeze authority are 2-of-4 multisigs. A multisig of Ed25519 keys is still Ed25519.',
    report: parseReport(mintMultisig),
    recordedOn: '12 and 13 Dec 2026',
  },
  {
    id: 'upgradeable-program',
    shortTitle: 'Upgradeable program',
    title: 'Upgradeable program with a program-derived authority',
    lookAt: 'The upgrade authority has no private key. Two signature-dependency checks also ran.',
    report: parseReport(program),
    recordedOn: '14 Dec 2026',
  },
  {
    id: 'stake-account',
    shortTitle: 'Stake account',
    title: 'Stake account with program-derived authorities',
    lookAt:
      'Staker and withdrawer are program-derived. Control passes to a program, so the risk is indirect.',
    report: parseReport(stake),
    recordedOn: '13 Dec 2026',
  },
  {
    id: 'wallet',
    shortTitle: 'System wallet',
    title: 'System wallet at a program-derived address',
    lookAt: 'The wallet key itself is program-derived, so the scan cannot name who signs for it.',
    report: parseReport(wallet),
    recordedOn: '13 Dec 2026',
  },
];

/** All recorded examples, richest first. */
export function listExamples(): readonly RecordedExample[] {
  return EXAMPLES;
}

/** Finds a recorded example by id, or `undefined`. */
export function findExample(id: string): RecordedExample | undefined {
  return EXAMPLES.find((example) => example.id === id);
}

/** Finds the recorded example for a scanned address, or `undefined`. */
export function findExampleByAddress(address: string): RecordedExample | undefined {
  return EXAMPLES.find((example) => example.report.target.address === address);
}
