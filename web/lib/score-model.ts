import { recomputeScore } from '@/lib/risk';
import type { Role } from '@/lib/labels';

/*
 * Formula v0.1 inputs for the calculator on the method page. The numbers repeat the tables in
 * `docs/methodology.md`, which the engine in `crates/lodemap-core/src/score/factors.rs` also
 * follows. `score-model.test.ts` checks them against that document and against the recorded
 * reports, so a change in one place fails a test until the others agree.
 */

/** Role weight in basis points, one per authority role. */
export const ROLE_WEIGHTS: Readonly<Record<Role, number>> = {
  'upgrade-authority': 10_000,
  'mint-authority': 9_000,
  withdrawer: 8_000,
  'wallet-key': 8_000,
  'token-owner': 6_000,
  'freeze-authority': 5_000,
  staker: 5_000,
  'extension-authority': 5_000,
  'multisig-signer': 4_000,
};

/** Roles whose value factor follows a SOL balance. The others always use 10,000. */
export const VALUE_BOUND_ROLES: readonly Role[] = [
  'wallet-key',
  'withdrawer',
  'staker',
  'token-owner',
];

/** True when the value factor of this role depends on a balance. */
export function isValueBound(role: Role): boolean {
  return VALUE_BOUND_ROLES.includes(role);
}

/** Value factor for a balance, in whole SOL. The first tier whose floor is reached wins. */
export const VALUE_TIERS: readonly {
  readonly id: string;
  readonly label: string;
  readonly factor: number;
}[] = [
  { id: 'under-1', label: 'Under 1 SOL', factor: 2_500 },
  { id: '1', label: '1 SOL or more', factor: 4_000 },
  { id: '10', label: '10 SOL or more', factor: 5_500 },
  { id: '100', label: '100 SOL or more', factor: 7_000 },
  { id: '1000', label: '1,000 SOL or more', factor: 8_500 },
  { id: '10000', label: '10,000 SOL or more', factor: 10_000 },
  { id: 'unread', label: 'No balance was read', factor: 5_000 },
];

/** Control factors that do not depend on signers. */
export const FIXED_CONTROL = {
  'direct-key': { label: 'Single Ed25519 key', factor: 10_000 },
  'pda-unresolved': { label: 'Program-derived address, controller not identified', factor: 4_000 },
  program: { label: 'Program', factor: 4_000 },
  unknown: { label: 'Unknown', factor: 5_000 },
  immutable: { label: 'Immutable', factor: 0 },
} as const;

/** Largest number of signers an SPL Token multisig can have. */
export const MAX_MULTISIG_SIGNERS = 11;

const REDUCTION_PER_SIGNER = 1_500;
const MAX_REDUCTION = 4_000;

/**
 * Control factor of an SPL multisig. The reduction is 1,500 for each independent signer the
 * threshold requires beyond the first, at most 4,000. Only on-curve Ed25519 signers count, and the
 * number used is the smaller of the threshold and that count.
 */
export function multisigControlFactor(threshold: number, ed25519Signers: number): number {
  if (!Number.isInteger(threshold) || threshold < 1) {
    throw new RangeError('threshold must be a whole number of at least 1');
  }
  if (!Number.isInteger(ed25519Signers) || ed25519Signers < 0) {
    throw new RangeError('the signer count must be a whole number of at least 0');
  }
  const used = Math.min(threshold, ed25519Signers);
  const reduction = Math.min(MAX_REDUCTION, REDUCTION_PER_SIGNER * Math.max(0, used - 1));
  return 10_000 - reduction;
}

export type ControlChoice =
  | { readonly kind: keyof typeof FIXED_CONTROL }
  | { readonly kind: 'spl-multisig'; readonly threshold: number; readonly ed25519Signers: number };

export interface ScoreInput {
  readonly role: Role;
  readonly control: ControlChoice;
  /** Id of a tier in `VALUE_TIERS`. Ignored for roles that are not value-bound. */
  readonly valueTier: string;
}

export interface ScoreResult {
  readonly roleWeight: number;
  readonly controlFactor: number;
  readonly valueFactor: number;
  /** Score in basis points. */
  readonly score: number;
}

/** The control factor of a choice. */
export function controlFactorOf(control: ControlChoice): number {
  return control.kind === 'spl-multisig'
    ? multisigControlFactor(control.threshold, control.ed25519Signers)
    : FIXED_CONTROL[control.kind].factor;
}

/** The value factor for a role and a tier id. Roles that are not value-bound always get 10,000. */
export function valueFactorOf(role: Role, tierId: string): number {
  if (!isValueBound(role)) return 10_000;
  const tier = VALUE_TIERS.find((candidate) => candidate.id === tierId);
  if (tier === undefined) throw new RangeError(`unknown value tier: ${tierId}`);
  return tier.factor;
}

/** Scores one authority with formula v0.1, using the same integer arithmetic as the reports. */
export function calculateScore(input: ScoreInput): ScoreResult {
  const roleWeight = ROLE_WEIGHTS[input.role];
  const controlFactor = controlFactorOf(input.control);
  const valueFactor = valueFactorOf(input.role, input.valueTier);
  return {
    roleWeight,
    controlFactor,
    valueFactor,
    score: recomputeScore(roleWeight, controlFactor, valueFactor),
  };
}

/** Writes the calculation out, for example `9,000 × 8,500 × 10,000 ÷ 10,000² = 76.5`. */
export function describeCalculation(result: ScoreResult, formattedScore: string): string {
  const n = (value: number) => value.toLocaleString('en-US');
  return `${n(result.roleWeight)} × ${n(result.controlFactor)} × ${n(result.valueFactor)} ÷ 10,000² = ${formattedScore}`;
}
