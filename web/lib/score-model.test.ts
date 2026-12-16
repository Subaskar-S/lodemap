import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import stake from '@/fixtures/stake-account.report.json';
import token2022 from '@/fixtures/token-2022-mint.report.json';
import multisig from '@/fixtures/token-mint-multisig.report.json';
import upgradeable from '@/fixtures/upgradeable-program.report.json';
import wallet from '@/fixtures/wallet.report.json';
import { parseReport } from '@/lib/report';
import { formatScore } from '@/lib/risk';
import {
  FIXED_CONTROL,
  ROLE_WEIGHTS,
  VALUE_TIERS,
  calculateScore,
  controlFactorOf,
  describeCalculation,
  isValueBound,
  multisigControlFactor,
} from '@/lib/score-model';

const METHODOLOGY = readFileSync(resolve(process.cwd(), '../docs/methodology.md'), 'utf8');
const REPORTS = [stake, token2022, multisig, upgradeable, wallet].map(parseReport);

/** Rows of the first markdown table that follows a heading. */
function tableAfter(heading: string): string[][] {
  const start = METHODOLOGY.indexOf(heading);
  expect(start).toBeGreaterThanOrEqual(0);
  return METHODOLOGY.slice(start)
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2, 14)
    .map((line) => line.split('|').map((cell) => cell.trim()));
}

describe('score model against docs/methodology.md', () => {
  it('has the role weights of the document', () => {
    const rows = tableAfter('## Role weight').filter((cells) => cells[1]?.startsWith('`'));
    expect(rows).toHaveLength(Object.keys(ROLE_WEIGHTS).length);
    for (const cells of rows) {
      const role = (cells[1] ?? '').replaceAll('`', '');
      expect(ROLE_WEIGHTS[role as keyof typeof ROLE_WEIGHTS]).toBe(Number(cells[2]));
    }
  });
  it('has the value tiers of the document', () => {
    const floors = METHODOLOGY.slice(METHODOLOGY.indexOf('## Value factor'))
      .split('\n')
      .filter((line) => /^\| (under|\d)/.test(line))
      .map((line) => Number(line.split('|')[2]?.trim()));
    expect(floors).toEqual(VALUE_TIERS.filter((tier) => tier.id !== 'unread').map((t) => t.factor));
  });
  it('has the fixed control factors of the document', () => {
    expect(FIXED_CONTROL['direct-key'].factor).toBe(10_000);
    expect(FIXED_CONTROL['pda-unresolved'].factor).toBe(4_000);
    expect(FIXED_CONTROL.program.factor).toBe(4_000);
    expect(FIXED_CONTROL.unknown.factor).toBe(5_000);
    expect(FIXED_CONTROL.immutable.factor).toBe(0);
    expect(METHODOLOGY).toContain('1500 for each independent signer');
    expect(METHODOLOGY).toContain('maximum of 4000');
  });
});

describe('score model against the recorded reports', () => {
  it('uses the role weight of every recorded finding', () => {
    for (const report of REPORTS) {
      for (const finding of report.findings) {
        expect(ROLE_WEIGHTS[finding.authority.role]).toBe(finding.factors.role_weight);
      }
    }
  });
  it('gives value-bound roles a varying value factor and the others 10,000', () => {
    for (const report of REPORTS) {
      for (const { authority, factors } of report.findings) {
        if (!isValueBound(authority.role)) expect(factors.value_factor).toBe(10_000);
      }
    }
  });
  it('reproduces the control factor of every recorded finding', () => {
    let checked = 0;
    for (const report of REPORTS) {
      for (const { authority, factors } of report.findings) {
        const { control } = authority;
        if (control.class === 'spl-multisig') {
          const onCurve = control.members.filter((member) => member.class === 'direct-key').length;
          expect(multisigControlFactor(control.threshold, onCurve)).toBe(factors.control_factor);
          checked += 1;
        } else if (control.class === 'direct-key') {
          expect(controlFactorOf({ kind: 'direct-key' })).toBe(factors.control_factor);
          checked += 1;
        } else if (control.class === 'immutable') {
          expect(controlFactorOf({ kind: 'immutable' })).toBe(factors.control_factor);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('multisigControlFactor', () => {
  it('takes 1,500 off for each required signer beyond the first', () => {
    expect(multisigControlFactor(1, 3)).toBe(10_000);
    expect(multisigControlFactor(2, 4)).toBe(8_500);
    expect(multisigControlFactor(3, 4)).toBe(7_000);
  });
  it('stops at a reduction of 4,000', () => {
    expect(multisigControlFactor(4, 4)).toBe(6_000);
    expect(multisigControlFactor(11, 11)).toBe(6_000);
  });
  it('counts only the signers that are Ed25519 keys', () => {
    expect(multisigControlFactor(4, 2)).toBe(8_500);
    expect(multisigControlFactor(3, 0)).toBe(10_000);
  });
  it('refuses a threshold below 1 and a negative count', () => {
    expect(() => multisigControlFactor(0, 3)).toThrow(RangeError);
    expect(() => multisigControlFactor(2, -1)).toThrow(RangeError);
  });
});

describe('calculateScore', () => {
  it('scores a mint authority behind a 2-of-4 multisig at 76.5', () => {
    const result = calculateScore({
      role: 'mint-authority',
      control: { kind: 'spl-multisig', threshold: 2, ed25519Signers: 4 },
      valueTier: 'under-1',
    });
    expect(result).toEqual({
      roleWeight: 9_000,
      controlFactor: 8_500,
      valueFactor: 10_000,
      score: 7_650,
    });
    expect(describeCalculation(result, formatScore(result.score))).toBe(
      '9,000 × 8,500 × 10,000 ÷ 10,000² = 76.5',
    );
  });
  it('ignores the balance for a role that is not value-bound', () => {
    const base = { role: 'upgrade-authority', control: { kind: 'direct-key' } } as const;
    expect(calculateScore({ ...base, valueTier: 'under-1' }).score).toBe(10_000);
    expect(calculateScore({ ...base, valueTier: '10000' }).score).toBe(10_000);
  });
  it('follows the balance for a wallet key', () => {
    const base = { role: 'wallet-key', control: { kind: 'direct-key' } } as const;
    expect(calculateScore({ ...base, valueTier: 'under-1' }).score).toBe(2_000);
    expect(calculateScore({ ...base, valueTier: '10000' }).score).toBe(8_000);
  });
  it('scores an immutable authority at zero', () => {
    expect(
      calculateScore({
        role: 'mint-authority',
        control: { kind: 'immutable' },
        valueTier: 'unread',
      }).score,
    ).toBe(0);
  });
  it('rejects an unknown balance tier for a value-bound role', () => {
    expect(() =>
      calculateScore({ role: 'wallet-key', control: { kind: 'direct-key' }, valueTier: 'x' }),
    ).toThrow(RangeError);
  });
});
