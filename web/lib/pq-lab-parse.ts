// Server-side only. Ajv builds validators with `new Function`, which the Content-Security-Policy
// forbids in the browser. Client components must not import this file (ESLint enforces it).
import schema from '@/lib/generated/pq-lab.schema.json';
import { createChecker } from '@/lib/schema';
import type { LabData } from '@/lib/generated/pq-lab';

const check = createChecker<LabData>(schema);

/** Thrown when data does not match the committed PQ lab schema. */
export class PqLabParseError extends Error {
  public constructor(public readonly problems: readonly string[]) {
    super(`The PQ lab data does not match the schema: ${problems.join('; ')}`);
    this.name = 'PqLabParseError';
  }
}

/** Parses untrusted JSON into `LabData` against the schema generated from the Rust types. */
export function parsePqLab(input: unknown): LabData {
  const result = check(input);
  if (result.ok) return result.value;
  throw new PqLabParseError(result.problems);
}
