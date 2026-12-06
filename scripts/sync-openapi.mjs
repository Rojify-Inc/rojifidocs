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

// The source includes internal operations alongside the public contract.
delete spec['x-admin-stage5-operations'];
delete spec['x-tenant-dashboard-operations'];

// The public site documents sandbox access until production release.
const sandboxServer = 'https://sandbox.rojifi.com/v1';
spec.servers = spec.servers?.filter(({ url }) => url === sandboxServer);
if (spec.servers?.length !== 1) {
  throw new Error('Expected one sandbox server in the source contract.');
}
spec.info.description = 'Use the Rojifi sandbox to test customer onboarding, deposits and payments. Production access opens at release.';

// The source contract uses the public schema names and routes directly.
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
