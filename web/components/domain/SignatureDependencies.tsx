import { BasisBadge } from '@/components/domain/BasisBadge';
import { explorerTxUrl } from '@/lib/explorer';
import type { BinaryReference, Report, SignatureDependency } from '@/lib/generated/report';

const KIND_LABELS: Readonly<Record<SignatureDependency['kind'], string>> = {
  'ed25519-precompile-use': 'Ed25519 precompile in recent transactions',
  'binary-reference': 'Byte patterns in the program binary',
};

const PATTERN_LABELS: Readonly<Record<BinaryReference['pattern'], string>> = {
  'ed25519-program-id': 'Ed25519 precompile id',
  'instructions-sysvar-id': 'Instructions sysvar id',
  'curve-syscall-name': 'Curve syscall name (sol_curve_)',
  'ed25519-text': 'Text "ed25519"',
  'curve25519-text': 'Text "curve25519"',
};

interface SignatureDependenciesProps {
  readonly dependencies: readonly SignatureDependency[];
  readonly cluster: Report['target']['cluster'];
}

/**
 * Where a program may rely on Ed25519 signature checks. These results are never scored. The
 * observed check shows co-occurrence in transactions. The heuristic check shows byte patterns.
 * Neither confirms that the program verifies signatures, and the text says so.
 */
export function SignatureDependencies({ dependencies, cluster }: SignatureDependenciesProps) {
  return (
    <section aria-labelledby="deps-title" className="flex flex-col gap-5">
      <div className="flex max-w-[68ch] flex-col gap-2">
        <h2 id="deps-title" className="text-lg font-semibold">
          Signature dependencies
        </h2>
        <p className="text-muted-foreground text-sm">
          Places where this program may rely on Ed25519 signature checks. A key registry cannot
          migrate these on its own, so a reviewer wants to know where they are. They are not part of
          any score.
        </p>
      </div>
      <ul className="flex flex-col gap-6">
        {dependencies.map((dependency) => (
          <li key={dependency.id} className="border-line border-l-2 pl-5">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-muted-foreground font-mono text-xs">{dependency.id}</p>
              <BasisBadge basis={dependency.basis} />
            </div>
            <h3 className="mt-1 font-medium">{KIND_LABELS[dependency.kind]}</h3>
            <p className="mt-2 max-w-[68ch] text-sm">{dependency.summary}</p>
            <Facts dependency={dependency} cluster={cluster} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Facts({
  dependency,
  cluster,
}: {
  readonly dependency: SignatureDependency;
  readonly cluster: Report['target']['cluster'];
}) {
  const { sample } = dependency;
  return (
    <div className="mt-3 flex flex-col gap-3 text-sm">
      {sample ? (
        <dl className="grid max-w-md grid-cols-[10rem_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Transactions read</dt>
          <dd className="font-mono tabular-nums">
            {sample.examined} of {sample.requested} requested
          </dd>
          <dt className="text-muted-foreground">With the precompile</dt>
          <dd className="font-mono tabular-nums">
            {sample.matching} of {sample.examined}
          </dd>
          {sample.oldest_slot && sample.newest_slot ? (
            <>
              <dt className="text-muted-foreground">Slot range</dt>
              <dd className="font-mono tabular-nums">
                {sample.oldest_slot.toLocaleString('en-US')} to{' '}
                {sample.newest_slot.toLocaleString('en-US')}
              </dd>
            </>
          ) : null}
        </dl>
      ) : null}

      {dependency.references.length > 0 ? (
        <div>
          <p className="text-muted-foreground">
            Patterns found
            {dependency.bytes_examined ? (
              <>
                {' '}
                in{' '}
                <span className="font-mono tabular-nums">
                  {dependency.bytes_examined.toLocaleString('en-US')}
                </span>{' '}
                bytes
              </>
            ) : null}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {dependency.references.map((reference) => (
              <li key={reference.pattern}>
                {PATTERN_LABELS[reference.pattern]}:{' '}
                <span className="font-mono tabular-nums">{reference.matches}</span>{' '}
                {reference.matches === 1 ? 'match' : 'matches'}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <details>
        <summary className="text-primary cursor-pointer font-medium">
          Evidence
          {sample && sample.matching_signatures.length > 0 ? ' and example transactions' : ''}
        </summary>
        <ul className="mt-3 flex flex-col gap-3">
          {dependency.evidence.map((item) => (
            <li key={`${item.rpc_method}-${item.note}`} className="border-line border-l-2 pl-4">
              <p>{item.note}</p>
              <p className="text-muted-foreground font-mono text-xs break-all">
                {item.rpc_method} on {item.account} at slot {item.slot.toLocaleString('en-US')}
              </p>
            </li>
          ))}
          {sample?.matching_signatures.map((signature) => {
            const url = explorerTxUrl(signature, cluster);
            return (
              <li key={signature} className="font-mono text-xs break-all">
                {url ? (
                  <a
                    href={url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="text-primary underline underline-offset-4"
                  >
                    {signature}
                  </a>
                ) : (
                  signature
                )}
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}
