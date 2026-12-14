'use client';

import { useEffect, useRef } from 'react';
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
import { formatPercent, formatScore, recomputeScore } from '@/lib/risk';
import type { Finding } from '@/lib/generated/report';

interface EvidenceDrawerProps {
  readonly finding: Finding | null;
  readonly formulaVersion: string;
  readonly onClose: () => void;
}

/** Side sheet with the evidence, the score factors and the signers behind one finding. */
export function EvidenceDrawer({ finding, formulaVersion, onClose }: EvidenceDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (finding && !dialog.open) dialog.showModal();
    if (!finding && dialog.open) dialog.close();
  }, [finding]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="evidence-title"
      className="bg-panel text-text border-line-strong my-0 mr-0 ml-auto h-dvh max-h-none w-full max-w-xl overflow-y-auto border-l p-0"
    >
      {finding ? (
        <DrawerBody finding={finding} formulaVersion={formulaVersion} onClose={onClose} />
      ) : null}
    </dialog>
  );
}

function DrawerBody({
  finding,
  formulaVersion,
  onClose,
}: Required<EvidenceDrawerProps> & { finding: Finding }) {
  const { factors, authority } = finding;
  const recomputed = recomputeScore(
    factors.role_weight,
    factors.control_factor,
    factors.value_factor,
  );
  const matches = recomputed === finding.score;
  return (
    <div className="flex min-h-full flex-col gap-8 p-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-muted font-mono text-sm">{finding.id}</p>
          <h2 id="evidence-title" className="text-xl font-semibold">
            {ROLE_LABELS[authority.role]}
          </h2>
          <p className="text-muted mt-1 text-sm">{ROLE_DESCRIPTIONS[authority.role]}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="border-line-strong hover:bg-bg min-h-11 shrink-0 rounded border px-4 text-sm"
        >
          Close
        </button>
      </header>

      <section aria-labelledby="ev-authority" className="flex flex-col gap-3">
        <h3 id="ev-authority" className="font-semibold">
          Authority
        </h3>
        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">Control</dt>
          <dd>{describeControl(authority.control)}</dd>
          <dt className="text-muted">Address</dt>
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
          <dt className="text-muted">Basis</dt>
          <dd>
            <BasisBadge basis={finding.basis} />
          </dd>
        </dl>
      </section>

      {authority.control.class === 'spl-multisig' ? (
        <section aria-labelledby="ev-signers" className="flex flex-col gap-3">
          <h3 id="ev-signers" className="font-semibold">
            Signers ({authority.control.threshold} of {authority.control.members.length} required)
          </h3>
          <ul className="flex flex-col gap-2 text-sm">
            {authority.control.members.map((member) => (
              <li
                key={member.key}
                className="border-line flex flex-wrap justify-between gap-2 border-b pb-2"
              >
                <span className="font-mono break-all">{member.key}</span>
                <span className="text-muted">{CONTROL_LABELS[member.class]}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted text-sm">
            Signer classes use the Ed25519 curve check only. A multisig of Ed25519 keys is still
            Ed25519.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="ev-score" className="flex flex-col gap-3">
        <h3 id="ev-score" className="font-semibold">
          Score, formula {formulaVersion}
        </h3>
        <p>
          <RiskBadge scoreBp={finding.score} />
        </p>
        <table className="w-full text-sm">
          <caption className="sr-only">Score factors in basis points</caption>
          <thead className="text-muted text-left">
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
        <p className="text-muted text-sm">{VALUE_INPUT_LABELS[factors.value_input]}</p>
        <p className="text-sm">
          Recomputed from the factors: <span className="font-mono">{formatScore(recomputed)}</span>.{' '}
          {matches
            ? 'It matches the reported score.'
            : 'It does not match the reported score. Do not rely on this report.'}
        </p>
      </section>

      <section aria-labelledby="ev-evidence" className="flex flex-col gap-3">
        <h3 id="ev-evidence" className="font-semibold">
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
                <dt className="text-muted">RPC method</dt>
                <dd className="font-mono">{item.rpc_method}</dd>
                <dt className="text-muted">Account</dt>
                <dd className="font-mono break-all">{item.account}</dd>
                <dt className="text-muted">Slot</dt>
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
        {formatPercent(bp)} <span className="text-muted">({bp.toLocaleString('en-US')} bp)</span>
      </td>
    </tr>
  );
}
