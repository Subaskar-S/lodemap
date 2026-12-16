// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlanList, repeatedActionOf } from '@/components/domain/PlanList';
import type { PlanStep } from '@/lib/generated/report';
function step(order: number, action: string): PlanStep {
  return { order, finding_id: `LODE-MINT-00${String(order)}`, action, rationale: 'because' };
}
describe('repeatedActionOf', () => {
  it('points a repeated action at the first step that has it', () => {
    const steps = [step(1, 'A'), step(2, 'B'), step(3, 'A'), step(4, 'A')];
    expect(repeatedActionOf(steps)).toEqual([null, null, 1, 1]);
  });
  it('is empty for no steps', () => {
    expect(repeatedActionOf([])).toEqual([]);
  });
});
describe('PlanList', () => {
  it('writes a shared action once and references it afterwards', () => {
    render(<PlanList steps={[step(1, 'Keep the multisig.'), step(2, 'Keep the multisig.')]} />);
    expect(screen.getAllByText('Keep the multisig.').length).toBe(1);
    expect(screen.getByText('Same action as step 1.')).toBeTruthy();
  });
  it('says so when there are no steps', () => {
    render(<PlanList steps={[]} />);
    expect(screen.getByText(/No plan steps/)).toBeTruthy();
  });
});
