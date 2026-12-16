import { REPO_URL, repoPath } from '@/lib/links';

/** How far along one way of using Lodemap is. Shown as a badge, so keep the words exact. */
export type UseCaseState = 'live' | 'works' | 'untested';

export interface UseCaseLink {
  readonly label: string;
  readonly href: string;
  /** True for a link that leaves the site. */
  readonly external: boolean;
}

export interface UseCase {
  readonly id: 'web' | 'cli' | 'action' | 'api';
  readonly title: string;
  readonly state: UseCaseState;
  /** Badge text. It says what was checked, not what is hoped. */
  readonly stateLabel: string;
  readonly summary: string;
  /** Text to copy and show in a code block. */
  readonly code: string;
  /** Short note under the code block. */
  readonly note: string;
  readonly links: readonly UseCaseLink[];
}

/** Sample address list line used in the CLI example. Replace it with an address you own. */
export const ADDRESS_PLACEHOLDER = '<ADDRESS>';

/**
 * The four ways to use Lodemap, in the order a newcomer should try them. Every command here is
 * copied from `docs/cli.md`, `docs/github-action.md` and `README.md`. Keep them in step.
 */
export const USE_CASES: readonly UseCase[] = [
  {
    id: 'web',
    title: 'Website',
    state: 'live',
    stateLabel: 'Live',
    summary:
      'Paste an address above. You get the authority map, scores, evidence and a migration plan, and you can download the report.',
    code: `/scan/live?address=${ADDRESS_PLACEHOLDER}&cluster=mainnet-beta`,
    note: 'This link pattern works on this site. Opening it scans again, so the result can change. Downloads: JSON, Markdown, HTML, SARIF and CycloneDX CBOM.',
    links: [
      { label: 'Open an example report', href: '/scan/token-2022-mint', external: false },
      { label: 'How scores work', href: '/method', external: false },
    ],
  },
  {
    id: 'cli',
    title: 'Command line',
    state: 'works',
    stateLabel: 'Works today',
    summary:
      'Scan one address or a list from a terminal or a script. The exit code is 1 when a score reaches --fail-on.',
    code: `git clone ${REPO_URL}\ncd lodemap\ncargo run --release -p lodemap-cli -- scan ${ADDRESS_PLACEHOLDER} --format md`,
    note: 'Needs rustup, which installs the pinned toolchain on the first run. The first build takes a few minutes. Formats: json, md, html, sarif, cbom.',
    links: [{ label: 'CLI guide', href: repoPath('docs/cli.md'), external: true }],
  },
  {
    id: 'action',
    title: 'GitHub Action',
    state: 'untested',
    stateLabel: 'Tested locally, not yet run on GitHub',
    summary:
      'Scan a list of addresses on a schedule and send the result to code scanning as SARIF.',
    code: `- uses: Subaskar-S/lodemap@<commit SHA>\n  with:\n    addresses-file: lodemap-addresses.txt\n    fail-on: "70"`,
    note: 'Pin the action to a commit SHA. The first run builds from source and takes several minutes.',
    links: [{ label: 'Action guide', href: repoPath('docs/github-action.md'), external: true }],
  },
  {
    id: 'api',
    title: 'HTTP API',
    state: 'works',
    stateLabel: 'Hosted API needs a token',
    summary:
      'POST /scan takes an address and a cluster and returns the same report as JSON. The website calls it for you.',
    code: `curl -X POST "$LODEMAP_API_URL/scan" \\\n  -H "authorization: Bearer $LODEMAP_API_TOKEN" \\\n  -H "content-type: application/json" \\\n  -d '{"address":"${ADDRESS_PLACEHOLDER}","cluster":"mainnet-beta"}'`,
    note: 'The hosted API is not open to the public yet. The request shape is the published contract. The API crate is in the repository so you can run your own and choose its token.',
    links: [
      { label: 'OpenAPI contract', href: repoPath('docs/schema/openapi.json'), external: true },
      { label: 'API crate', href: repoPath('crates/lodemap-api'), external: true },
    ],
  },
] as const;
