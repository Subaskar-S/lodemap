// Server-side only. See lib/schema.ts: Ajv cannot run in the browser under the CSP.
import schema from '@/lib/generated/report.schema.json';
import { createChecker } from '@/lib/schema';
import type { Report } from '@/lib/generated/report';

const check = createChecker<Report>(schema);

/** Thrown when data does not match the committed report schema. */
export class ReportParseError extends Error {
  public constructor(public readonly problems: readonly string[]) {
    super(`The report does not match the schema: ${problems.join('; ')}`);
    this.name = 'ReportParseError';
  }
}

/**
 * Parses untrusted JSON into a `Report`. The check runs against the JSON Schema generated from the
 * Rust types, so a mismatch between the API and the web app fails here and not inside a component.
 */
export function parseReport(input: unknown): Report {
  const result = check(input);
  if (result.ok) return result.value;
  throw new ReportParseError(result.problems);
}
