import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [checkout, ref, ...extra] = process.argv.slice(2);
if (!checkout || extra.length || ref?.startsWith('-')) {
  throw new Error('Usage: node scripts/sync-openapi.mjs <rojifiapi-checkout-path> [git-ref]');
}

const contractPath = 'docs/architecture/public-api-v0/openapi.json';
const source = ref
  ? execFileSync('git', ['-C', resolve(checkout), 'show', `${ref}:${contractPath}`], { encoding: 'utf8' })
  : readFileSync(resolve(checkout, contractPath), 'utf8');

const spec = JSON.parse(source);
if (!/^3\.1\.\d+$/.test(spec?.openapi) || !Object.keys(spec.paths ?? {}).length) {
  throw new Error('Expected a non-empty OpenAPI 3.1 contract.');
}

// The source includes staff-only documentation alongside the public contract.
delete spec['x-admin-stage5-operations'];

// The simulator alias still points to the path before the public base moved to servers.
const simulator = spec.paths['/sandbox/deposits/simulate']?.post;
const oldPrefix = '#/paths/~1api~1v0~1deposits~1simulate/post/';
const newPrefix = '#/paths/~1deposits~1simulate/post/';
for (const reference of [...(simulator?.parameters ?? []), simulator?.requestBody]) {
  if (reference?.$ref?.startsWith(oldPrefix)) {
    reference.$ref = newPrefix + reference.$ref.slice(oldPrefix.length);
  }
}

const content = JSON.stringify(spec, null, 2) + '\n';
const output = fileURLToPath(new URL('../api-reference/openapi.json', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'rojifi-openapi-'));
const candidate = join(directory, 'openapi.json');
try {
  writeFileSync(candidate, content);
  execFileSync('npx', ['-y', '@redocly/cli@2.85.0', 'lint', '--extends', 'spec', candidate], { stdio: 'inherit' });
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, content);
} finally {
  unlinkSync(candidate);
  rmdirSync(directory);
}
console.log(`Synced ${output}`);
