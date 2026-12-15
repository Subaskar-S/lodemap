// Generates TypeScript types and a schema copy from the Rust-generated JSON Schemas.
// `node scripts/gen-types.mjs`          writes the files.
// `node scripts/gen-types.mjs --check`  fails if a committed file is out of date.
import { readFile, writeFile } from 'node:fs/promises';
import { compile } from 'json-schema-to-typescript';

const TARGETS = [
  { schema: '../../docs/schema/report.schema.json', root: 'Report', name: 'report' },
  { schema: '../../docs/schema/pq-lab.schema.json', root: 'LabData', name: 'pq-lab' },
];

const check = process.argv.includes('--check');
let stale = false;

/**
 * The API request type comes from the OpenAPI document. Only the request schemas are used: the
 * report types are generated from `report.schema.json` above. References are moved from
 * `#/components/schemas/` to `#/$defs/` so the generator can resolve them.
 */
async function generateApiTypes() {
  const document = JSON.parse(
    await readFile(new URL('../../docs/schema/openapi.json', import.meta.url), 'utf8'),
  );
  const { schemas } = document.components;
  const names = ['ScanRequest', 'ApiCluster', 'ApiFormat'];
  const $defs = Object.fromEntries(names.map((name) => [name, schemas[name]]));
  const rewrite = (text) => text.replaceAll('#/components/schemas/', '#/$defs/');
  const schema = JSON.parse(rewrite(JSON.stringify({ $ref: '#/$defs/ScanRequest', $defs })));
  const banner =
    '/* eslint-disable */\n// Generated from docs/schema/openapi.json. Do not edit.\n// Regenerate with `pnpm gen:types`.';
  return compile(schema, 'ScanRequest', {
    bannerComment: banner,
    additionalProperties: false,
    format: false,
  });
}
const apiTypesUrl = new URL('../lib/generated/api.ts', import.meta.url);
const apiTypes = await generateApiTypes();
if (check) {
  const current = await readFile(apiTypesUrl, 'utf8').catch(() => '');
  if (current !== apiTypes) {
    console.error('lib/generated/api.ts is out of date. Run `pnpm gen:types`.');
    stale = true;
  }
} else {
  await writeFile(apiTypesUrl, apiTypes);
}

for (const { schema, root, name } of TARGETS) {
  const schemaUrl = new URL(schema, import.meta.url);
  const typesUrl = new URL(`../lib/generated/${name}.ts`, import.meta.url);
  const copyUrl = new URL(`../lib/generated/${name}.schema.json`, import.meta.url);
  const schemaText = await readFile(schemaUrl, 'utf8');
  const banner = `/* eslint-disable */\n// Generated from docs/schema/${name}.schema.json. Do not edit.\n// Regenerate with \`pnpm gen:types\`.`;
  const generated = await compile(JSON.parse(schemaText), root, {
    bannerComment: banner,
    additionalProperties: false,
    format: false,
  });
  if (check) {
    const currentTypes = await readFile(typesUrl, 'utf8').catch(() => '');
    const currentCopy = await readFile(copyUrl, 'utf8').catch(() => '');
    if (currentTypes !== generated || currentCopy !== schemaText) {
      console.error(`lib/generated/${name}.* is out of date. Run \`pnpm gen:types\`.`);
      stale = true;
    }
  } else {
    await writeFile(typesUrl, generated);
    await writeFile(copyUrl, schemaText);
  }
}

if (stale) process.exit(1);
