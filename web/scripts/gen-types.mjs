// Generates lib/generated/report.ts from the Rust-generated JSON Schema.
// `node scripts/gen-types.mjs`          writes the file.
// `node scripts/gen-types.mjs --check`  fails if the committed file is out of date.
import { readFile, writeFile } from 'node:fs/promises';
import { compile } from 'json-schema-to-typescript';

const schemaPath = new URL('../../docs/schema/report.schema.json', import.meta.url);
const outPath = new URL('../lib/generated/report.ts', import.meta.url);

const schema = JSON.parse(await readFile(schemaPath, 'utf8'));
const banner =
  '/* eslint-disable */\n// Generated from docs/schema/report.schema.json. Do not edit.\n// Regenerate with `pnpm gen:types`.';
const generated = await compile(schema, 'Report', {
  bannerComment: banner,
  additionalProperties: false,
  format: false,
});

if (process.argv.includes('--check')) {
  const current = await readFile(outPath, 'utf8').catch(() => '');
  if (current !== generated) {
    console.error('lib/generated/report.ts is out of date. Run `pnpm gen:types`.');
    process.exit(1);
  }
} else {
  await writeFile(outPath, generated);
}
