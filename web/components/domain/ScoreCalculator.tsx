'use client';
import { useId, useState } from 'react';
import { RiskBadge } from '@/components/domain/RiskBadge';
import { Card, CardContent } from '@/components/ui/card';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/labels';
import { formatPercent, formatScore } from '@/lib/risk';
import {
  FIXED_CONTROL,
  MAX_MULTISIG_SIGNERS,
  ROLE_WEIGHTS,
  VALUE_TIERS,
  calculateScore,
  describeCalculation,
  isValueBound,
} from '@/lib/score-model';
import type { Role } from '@/lib/labels';
import type { ControlChoice } from '@/lib/score-model';

type ControlKind = keyof typeof FIXED_CONTROL | 'spl-multisig';

const ROLES = Object.keys(ROLE_WEIGHTS) as Role[];
const CONTROL_KINDS: readonly ControlKind[] = [
  'direct-key',
  'spl-multisig',
  'pda-unresolved',
  'program',
  'unknown',
  'immutable',
];
const COUNTS = Array.from({ length: MAX_MULTISIG_SIGNERS }, (_, index) => index + 1);
const SELECT_CLASS = 'border-input bg-background h-11 w-full rounded-md border px-3 text-sm';

function controlLabel(kind: ControlKind): string {
  return kind === 'spl-multisig' ? 'SPL multisig of Ed25519 keys' : FIXED_CONTROL[kind].label;
}

function isRole(value: string): value is Role {
  return ROLES.some((role) => role === value);
}

function isControlKind(value: string): value is ControlKind {
  return CONTROL_KINDS.some((kind) => kind === value);
}

/**
 * Lets a reader try formula v0.1. Every choice is a value the engine can produce, so the score
 * shown is one a real scan could return. The arithmetic is the same function the reports use.
 */
export function ScoreCalculator() {
  const id = useId();
  const [role, setRole] = useState<Role>('mint-authority');
  const [kind, setKind] = useState<ControlKind>('spl-multisig');
  const [threshold, setThreshold] = useState(2);
  const [signers, setSigners] = useState(4);
  const [tier, setTier] = useState('under-1');
  const control: ControlChoice =
    kind === 'spl-multisig' ? { kind, threshold, ed25519Signers: signers } : { kind };
  const result = calculateScore({ role, control, valueTier: tier });
  const single = calculateScore({ role, control: { kind: 'direct-key' }, valueTier: tier });
  const valueBound = isValueBound(role);
  const lowered = single.score - result.score;
  return (
    <Card>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-role`} className="text-sm font-medium">
              Role of the authority
            </label>
            <select
              id={`${id}-role`}
              value={role}
              className={SELECT_CLASS}
              onChange={(event) => {
                if (isRole(event.target.value)) setRole(event.target.value);
              }}
            >
              {ROLES.map((option) => (
                <option key={option} value={option}>
                  {ROLE_LABELS[option]}
                </option>
              ))}
            </select>
            <p className="text-muted-foreground text-xs">{ROLE_DESCRIPTIONS[role]}</p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-control`} className="text-sm font-medium">
              Who controls it
            </label>
            <select
              id={`${id}-control`}
              value={kind}
              className={SELECT_CLASS}
              onChange={(event) => {
                if (isControlKind(event.target.value)) setKind(event.target.value);
              }}
            >
              {CONTROL_KINDS.map((option) => (
                <option key={option} value={option}>
                  {controlLabel(option)}
                </option>
              ))}
            </select>
          </div>
          {kind === 'spl-multisig' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-threshold`} className="text-sm font-medium">
                  Signatures required
                </label>
                <select
                  id={`${id}-threshold`}
                  value={threshold}
                  className={SELECT_CLASS}
                  onChange={(event) => {
                    setThreshold(Number(event.target.value));
                  }}
                >
                  {COUNTS.map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${id}-signers`} className="text-sm font-medium">
                  Signers that are Ed25519 keys
                </label>
                <select
                  id={`${id}-signers`}
                  value={signers}
                  className={SELECT_CLASS}
                  onChange={(event) => {
                    setSigners(Number(event.target.value));
                  }}
                >
                  {COUNTS.map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-muted-foreground text-xs sm:col-span-2">
                The engine takes 1,500 off for each required signer beyond the first, up to 4,000.
                It counts the smaller of the two numbers, and only signers that are Ed25519 keys.
              </p>
            </div>
          ) : null}
          {valueBound ? (
            <div className="flex flex-col gap-1">
              <label htmlFor={`${id}-value`} className="text-sm font-medium">
                SOL balance that was read
              </label>
              <select
                id={`${id}-value`}
                value={tier}
                className={SELECT_CLASS}
                onChange={(event) => {
                  setTier(event.target.value);
                }}
              >
                {VALUE_TIERS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              This role does not use a balance. Its value factor is always 10,000.
            </p>
          )}
        </form>
        <div role="status" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-4xl font-semibold tabular-nums">
              {formatScore(result.score)}
            </span>
            <RiskBadge scoreBp={result.score} />
          </div>
          <p className="font-mono text-sm break-words">
            {describeCalculation(result, formatScore(result.score))}
          </p>
          <table className="w-full text-sm">
            <caption className="sr-only">Factors of the score in basis points</caption>
            <tbody className="font-mono tabular-nums">
              {(
                [
                  ['Role weight', result.roleWeight],
                  ['Control factor', result.controlFactor],
                  ['Value factor', result.valueFactor],
                ] as const
              ).map(([label, value]) => (
                <tr key={label} className="border-border border-t">
                  <th scope="row" className="py-1 text-left font-sans font-normal">
                    {label}
                  </th>
                  <td className="py-1 text-right">
                    {formatPercent(value)}{' '}
                    <span className="text-muted-foreground">
                      ({value.toLocaleString('en-US')} bp)
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-muted-foreground text-sm">
            {lowered > 0
              ? `Compared with one Ed25519 key in the same role (${formatScore(single.score)}), this control lowers the score by ${formatScore(lowered)}. A multisig of Ed25519 keys is still Ed25519, so this models the effort of compromising several keys and is not quantum immunity.`
              : kind === 'direct-key'
                ? 'One Ed25519 key is the reference case. Try a multisig to see the score fall.'
                : 'This control does not lower the score compared with one Ed25519 key.'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
