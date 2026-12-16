import type { Authority, Finding, Report } from '@/lib/generated/report';

export type Role = Authority['role'];
type ControlClass = Authority['control']['class'];
type TargetKind = Report['target']['kind'];
type ValueInput = Finding['factors']['value_input'];

/** Plain-language label for an authority role. */
export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  'upgrade-authority': 'Upgrade authority',
  'mint-authority': 'Mint authority',
  'freeze-authority': 'Freeze authority',
  staker: 'Staker',
  withdrawer: 'Withdrawer',
  'token-owner': 'Token owner',
  'extension-authority': 'Extension authority',
  'wallet-key': 'Wallet key',
  'multisig-signer': 'Multisig signer',
};

/** One factual sentence per role, shown in the evidence drawer. */
export const ROLE_DESCRIPTIONS: Readonly<Record<Role, string>> = {
  'upgrade-authority': 'Can replace the code of this program.',
  'mint-authority': 'Can create new tokens of this mint.',
  'freeze-authority': 'Can freeze token accounts of this mint.',
  staker: 'Can delegate and manage this stake account.',
  withdrawer: 'Can withdraw funds from this stake account.',
  'token-owner': 'Owns a token account.',
  'extension-authority': 'Controls a Token-2022 extension of this mint.',
  'wallet-key': 'Controls this wallet.',
  'multisig-signer': 'Is one signer of a multisig.',
};

/** Plain-language label for how an authority is controlled. */
export const CONTROL_LABELS: Readonly<Record<ControlClass, string>> = {
  'direct-key': 'Single key',
  'spl-multisig': 'Multisig',
  pda: 'Program-derived address',
  program: 'Program',
  immutable: 'Immutable',
  unknown: 'Unknown',
};

/** Plain-language label for the kind of scanned account. */
export const TARGET_KIND_LABELS: Readonly<Record<TargetKind, string>> = {
  'system-wallet': 'Wallet',
  'upgradeable-program': 'Upgradeable program',
  'token-mint': 'Token mint',
  'stake-account': 'Stake account',
  multisig: 'Multisig',
  unknown: 'Unrecognised account',
};

/** Short label for the centre of the authority map, where space is tight. */
export const TARGET_KIND_SHORT_LABELS: Readonly<Record<TargetKind, string>> = {
  'system-wallet': 'Wallet',
  'upgradeable-program': 'Program',
  'token-mint': 'Token mint',
  'stake-account': 'Stake account',
  multisig: 'Multisig',
  unknown: 'Unrecognised',
};

/** Plain-language label for how the value factor of a score was obtained. */
export const VALUE_INPUT_LABELS: Readonly<Record<ValueInput, string>> = {
  'not-applicable': 'Not applicable. This role does not depend on a balance.',
  measured: 'Measured from a balance read during the scan.',
  unavailable: 'Unavailable. The balance was not read, so a neutral factor is used.',
};

/** Describes the control structure in one short phrase, such as `Multisig, 2 of 4`. */
export function describeControl(control: Authority['control']): string {
  switch (control.class) {
    case 'spl-multisig':
      return `Multisig, ${String(control.threshold)} of ${String(control.members.length)}`;
    case 'pda':
      return control.unresolved
        ? 'Program-derived address, controller not resolved'
        : CONTROL_LABELS.pda;
    case 'unknown':
      return `Unknown. ${control.reason}`;
    default:
      return CONTROL_LABELS[control.class];
  }
}
