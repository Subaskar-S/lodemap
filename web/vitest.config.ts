import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['lib/**/*.test.ts', 'components/**/*.test.tsx'],
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      // The standards ask for 80 percent on `lib/`, where the logic lives. Components are covered
      // by their own tests and by the Playwright suite, so they are not part of this number.
      include: ['lib/**/*.ts'],
      exclude: ['lib/**/*.test.ts', 'lib/generated/**'],
      reporter: ['text-summary', 'text'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
