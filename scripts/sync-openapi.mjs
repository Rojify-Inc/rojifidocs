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
delete spec['x-tenant-dashboard-operations'];

// The public site documents sandbox access until production release.
const sandboxServer = 'https://sandbox.rojifi.com/v1';
spec.servers = spec.servers?.filter(({ url }) => url === sandboxServer);
if (spec.servers?.length !== 1) {
  throw new Error('Expected one sandbox server in the source contract.');
}
spec.info.description = 'Use the Rojifi sandbox to test customer onboarding, deposits and payments. Production access opens at release.';

// Resolve the simulator alias's legacy path references to the public operation.
// Mintlify renders the request body reliably when it is present on this operation.
const simulator = spec.paths['/sandbox/deposits/simulate']?.post;
const deposits = spec.paths['/deposits/simulate']?.post;
if (simulator && deposits) {
  const target = (suffix) => [
    `#/paths/~1api~1v0~1deposits~1simulate/post/${suffix}`,
    `#/paths/~1deposits~1simulate/post/${suffix}`,
  ];
  if (simulator.parameters) {
    simulator.parameters = simulator.parameters.map((parameter) => {
      const index = deposits.parameters?.findIndex((_, i) => target(`parameters/${i}`).includes(parameter.$ref));
      return index >= 0 ? deposits.parameters[index] : parameter;
    });
  }
  if (deposits.requestBody && target('requestBody').includes(simulator.requestBody?.$ref)) {
    simulator.requestBody = deposits.requestBody;
  }
}

// Remove hidden operations after resolving references to the simulator alias.
const methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
for (const [path, item] of Object.entries(spec.paths)) {
  for (const method of methods) {
    if (item[method]?.['x-public-docs'] === false) {
      delete item[method];
    }
  }
  if (!methods.some((method) => item[method])) {
    delete spec.paths[path];
  }
}

const publicSchemaNames = new Map([
  ['CanonicalTransaction', 'Transaction'],
  ['LegacyPayout', 'Payout'],
  ['LegacyBeneficiary', 'Beneficiary'],
  ['LegacyCustomer', 'Customer'],
  ['LegacyDepositAccount', 'DepositAccount'],
  ['LegacyResourceId', 'ResourceId'],
  ['PublicDeposit', 'Deposit'],
  ['PublicCustomerDocument', 'CustomerDocument'],
  ['TenantId', 'AccountId'],
]);

const schemas = spec.components.schemas;
for (const name of publicSchemaNames.values()) {
  if (Object.hasOwn(schemas, name)) {
    throw new Error(`Cannot rename a schema: ${name} already exists.`);
  }
}
spec.components.schemas = Object.fromEntries(Object.entries(schemas).map(([name, schema]) => {
  const publicName = publicSchemaNames.get(name);
  return publicName ? [publicName, { ...schema, title: publicName }] : [name, schema];
}));

const publicDescriptions = new Map([
  ['Conflict. MONEY_SCOPE_BLOCKED means a ledger used by this operation requires review.',
    'Conflict. The money_scope_blocked error code means Rojifi must review a ledger used by this request.'],
  ['Send only the fields that you want to change. Tenant edits during review return HTTP 409 with customer_under_review.',
    'Send only the fields that you want to change. If you edit a customer during review, the API returns HTTP 409 with customer_under_review.'],
  ['Rojifi onboarding review status. Submitted means the record is complete and ready for the tenant to submit for review.',
    'Rojifi onboarding review status. Submitted means the record is complete and ready for submission from your account.'],
]);

const content = JSON.stringify(spec, (key, value) => {
  if (key === '$ref' && typeof value === 'string') {
    return value.replace(/^(#\/components\/schemas\/)([^/]+)/, (_, prefix, name) =>
      prefix + (publicSchemaNames.get(name) ?? name));
  }
  if (key === 'description') return publicDescriptions.get(value) ?? value;
  return value;
}, 2) + '\n';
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
