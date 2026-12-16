import { BasisBadge } from '@/components/domain/BasisBadge';
import { CopyButton } from '@/components/domain/CopyButton';
import { RiskBadge } from '@/components/domain/RiskBadge';
import {
  CONTROL_LABELS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  VALUE_INPUT_LABELS,
  describeControl,
} from '@/lib/labels';
import { describeCalculation } from '@/lib/score-model';
import { formatPercent, formatScore, recomputeScore } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';
import type { ReactNode } from 'react';

interface FindingDetailProps {
  readonly finding: Finding;
  readonly formulaVersion: string;
  /** Element id of the title. The drawer points `aria-labelledby` at it. */
  readonly titleId: string;
  /** `h1` on a page of its own, `h2` inside the drawer. */
  readonly titleLevel: 'h1' | 'h2';
  /** A control shown beside the title, for example a close button. */
  readonly action?: ReactNode;
}

/** The evidence, score factors and signers behind one finding. Pure, so it can render on the server. */
export function FindingDetail({
  finding,
  formulaVersion,
  titleId,
  titleLevel,
  action,
}: FindingDetailProps) {
  const { factors, authority } = finding;
  const recomputed = recomputeScore(
    factors.role_weight,
    factors.control_factor,
    factors.value_factor,
  );
  const matches = recomputed === finding.score;
  const Title = titleLevel;
  return (
    <div className="flex min-h-full flex-col gap-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground font-mono text-sm">{finding.id}</p>
          <Title id={titleId} className="text-xl font-semibold">
            {ROLE_LABELS[authority.role]}
          </Title>
          <p className="text-muted-foreground mt-1 text-sm">{ROLE_DESCRIPTIONS[authority.role]}</p>
        </div>
        {action}
      </header>
      <section aria-labelledby={`${titleId}-authority`} className="flex flex-col gap-3">
        <h3 id={`${titleId}-authority`} className="font-semibold">
          Authority
        </h3>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Control</dt>
          <dd>{describeControl(authority.control)}</dd>
          <dt className="text-muted-foreground">Address</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {authority.key ? (
              <>
                <span className="font-mono break-all">{authority.key}</span>
                <CopyButton value={authority.key} label="Copy address" />
              </>
            ) : (
              <span>No key. The authority is immutable.</span>
            )}
          </dd>
          <dt className="text-muted-foreground">Basis</dt>
          <dd>
            <BasisBadge basis={finding.basis} />
          </dd>
        </dl>
      </section>
      <section aria-labelledby={`${titleId}-score`} className="flex flex-col gap-3">
        <h3 id={`${titleId}-score`} className="font-semibold">
          Score, formula {formulaVersion}
        </h3>
        <p>
          <RiskBadge scoreBp={finding.score} />
        </p>
        <table className="w-full text-sm">
          <caption className="sr-only">Score factors in basis points</caption>
          <thead className="text-muted-foreground text-left">
            <tr>
              <th scope="col" className="py-1 font-medium">
                Factor
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Value
              </th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            <FactorRow label="Role weight" bp={factors.role_weight} />
            <FactorRow label="Control factor" bp={factors.control_factor} />
            <FactorRow label="Value factor" bp={factors.value_factor} />
          </tbody>
        </table>
        <p className="text-muted-foreground text-sm">
          bp means basis points: 10,000 bp is 100%. {VALUE_INPUT_LABELS[factors.value_input]}
        </p>
        <p className="font-mono text-sm break-words">
          {describeCalculation(
            {
              roleWeight: factors.role_weight,
              controlFactor: factors.control_factor,
              valueFactor: factors.value_factor,
              score: recomputed,
            },
            formatScore(recomputed),
          )}
        </p>
        <p className="text-sm">
          Recomputed from the factors: <span className="font-mono">{formatScore(recomputed)}</span>.{' '}
          {matches
            ? 'It matches the reported score.'
            : 'It does not match the reported score. Do not rely on this report.'}
        </p>
      </section>
      {authority.control.class === 'spl-multisig' ? (
        <section aria-labelledby={`${titleId}-signers`} className="flex flex-col gap-3">
          <h3 id={`${titleId}-signers`} className="font-semibold">
            Signers ({authority.control.threshold} of {authority.control.members.length} required)
          </h3>
          <ul className="flex flex-col gap-2 text-sm">
            {authority.control.members.map((member) => (
              <li
                key={member.key}
                className="border-line flex flex-wrap justify-between gap-2 border-b pb-2"
              >
                <span className="font-mono break-all">{member.key}</span>
                <span className="text-muted-foreground">{CONTROL_LABELS[member.class]}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-sm">
            Signer classes use the Ed25519 curve check only. A multisig of Ed25519 keys is still
            Ed25519.
          </p>
        </section>
      ) : null}
      <section aria-labelledby={`${titleId}-evidence`} className="flex flex-col gap-3">
        <h3 id={`${titleId}-evidence`} className="font-semibold">
          Evidence
        </h3>
        <ol className="flex flex-col gap-4">
          {finding.authority.evidence.map((item) => (
            <li
              key={`${item.account}-${String(item.slot)}-${item.note}`}
              className="border-line border-l-2 pl-4 text-sm"
            >
              <p>{item.note}</p>
              <dl className="mt-2 grid grid-cols-[6rem_1fr] gap-x-4 gap-y-1">
                <dt className="text-muted-foreground">RPC method</dt>
                <dd className="font-mono">{item.rpc_method}</dd>
                <dt className="text-muted-foreground">Account</dt>
                <dd className="font-mono break-all">{item.account}</dd>
                <dt className="text-muted-foreground">Slot</dt>
                <dd className="font-mono tabular-nums">{item.slot.toLocaleString('en-US')}</dd>
              </dl>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function FactorRow({ label, bp }: { readonly label: string; readonly bp: number }) {
  return (
    <tr className="border-line border-t">
      <th scope="row" className="py-1 text-left font-sans font-normal">
        {label}
      </th>
      <td className="py-1 text-right">
        {formatPercent(bp)}{' '}
        <span className="text-muted-foreground">({bp.toLocaleString('en-US')} bp)</span>
      </td>
    </tr>
  );
}
