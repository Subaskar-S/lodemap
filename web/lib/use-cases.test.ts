import { describe, expect, it } from 'vitest';
import { ADDRESS_PLACEHOLDER, USE_CASES } from '@/lib/use-cases';

describe('USE_CASES', () => {
  it('lists the website, the command line, the GitHub Action and the API once each', () => {
    expect(USE_CASES.map((useCase) => useCase.id)).toEqual(['web', 'cli', 'action', 'api']);
  });
  it('uses the real command line from the docs', () => {
    const cli = USE_CASES.find((useCase) => useCase.id === 'cli');
    expect(cli?.code).toContain(`scan ${ADDRESS_PLACEHOLDER}`);
    expect(cli?.code).toContain('cargo run --release -p lodemap-cli');
  });
  it('shows the action inputs that action.yml defines', () => {
    const action = USE_CASES.find((useCase) => useCase.id === 'action');
    expect(action?.code).toContain('addresses-file:');
    expect(action?.code).toContain('fail-on:');
  });
  it('says plainly that the Action has not run on GitHub and the API needs a token', () => {
    const labels = Object.fromEntries(USE_CASES.map((useCase) => [useCase.id, useCase.stateLabel]));
    expect(labels.action).toMatch(/not yet run on GitHub/);
    expect(labels.api).toMatch(/needs a token/);
  });
  it('keeps the hosting vendor out of public copy', () => {
    const text = JSON.stringify(USE_CASES).toLowerCase();
    expect(text).not.toContain('vercel');
  });
  it('marks every link outside the site as external', () => {
    for (const useCase of USE_CASES) {
      for (const link of useCase.links) {
        expect(link.external).toBe(link.href.startsWith('https://'));
      }
    }
  });
});
