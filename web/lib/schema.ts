// Server-side only. Ajv builds validators with `new Function`, which the Content-Security-Policy
// forbids in the browser. Client components must not import this file (ESLint enforces it).
import Ajv2020 from 'ajv/dist/2020';
import type { ErrorObject } from 'ajv';

const ajv = new Ajv2020({ allErrors: true, strict: false });

// The Rust schemas mark integers with width names that Ajv does not know. Register them as plain
// integers. Non-negative widths also reject negative numbers. Bounds beyond 2^53 cannot be
// represented in a JSON number in a browser anyway.
for (const name of ['uint', 'uint8', 'uint16', 'uint32', 'uint64']) {
  ajv.addFormat(name, { type: 'number', validate: (n: number) => Number.isInteger(n) && n >= 0 });
}
for (const name of ['int8', 'int16', 'int32', 'int64']) {
  ajv.addFormat(name, { type: 'number', validate: (n: number) => Number.isInteger(n) });
}

/** A compiled check of unknown data against a JSON Schema generated from Rust types. */
export type Checker<T> = (
  input: unknown,
) => { ok: true; value: T } | { ok: false; problems: string[] };

/** Compiles a schema once and returns a checker that lists every problem it finds. */
export function createChecker<T>(schema: object): Checker<T> {
  const validate = ajv.compile<T>(schema);
  return (input) => {
    if (validate(input)) return { ok: true, value: input };
    return { ok: false, problems: describe(validate.errors ?? []) };
  };
}

function describe(errors: readonly ErrorObject[]): string[] {
  return errors.map(
    (e) => `${e.instancePath === '' ? '/' : e.instancePath} ${e.message ?? 'is invalid'}`,
  );
}
