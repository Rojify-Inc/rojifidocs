import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const defaultSource = fileURLToPath(new URL('../../documentation/src/data/docs.ts', import.meta.url));
const check = process.argv.includes('--check');
const [sourcePath, ...extraArguments] = process.argv.slice(2).filter((argument) => argument !== '--check');
if (extraArguments.length || sourcePath?.startsWith('-')) {
  throw new Error('Usage: node scripts/docs-ts-to-openapi.mjs [path/to/docs.ts] [--check]');
}
const source = resolve(sourcePath ?? defaultSource);
const { DOCS_DATA } = await import(pathToFileURL(source).href);
const version = DOCS_DATA.find((entry) => entry.isLatest);
const overview = version.tabs.guides.flatMap((group) => group.pages)
  .find((page) => page.id === 'introduction');

function environmentUrls() {
  const baseUrls = overview.content.find(({ content }) => content?.startsWith('Sandbox API:')).content;
  const entries = [...baseUrls.matchAll(/^(Sandbox|Production) (API|Auth):\s+(https:\/\/\S+)$/gm)];
  if (entries.length !== 4) throw new Error('Expected sandbox and production URLs for the API and Auth.');
  return Object.fromEntries(entries.map(([, environment, service, url]) => [
    `${environment} ${service}`, { url, description: environment },
  ]));
}

function rewriteLinks(description) {
  return description.replaceAll(
    /(?:https:\/\/(?:www\.|docs\.)?rojifi\.com)?\/docs\/v1\/(guides|api-reference|sdks|changelog)\/([a-z0-9-]+)/g,
    '/$1/$2',
  ).replaceAll('Bearer {{AccessToken}}', '`Bearer {{AccessToken}}`');
}

const environments = environmentUrls();
const apiServers = [environments['Sandbox API'], environments['Production API']];
const authServers = [environments['Sandbox Auth'], environments['Production Auth']];
const paths = {};
const tags = [];
const schemas = {};
const requestModels = new Map();

function typeSchema(type, items) {
  switch (type) {
    case 'uuid':
    case 'string (UUID)':
      return { type: 'string', format: 'uuid' };
    case 'date-time':
      return { type: 'string', format: 'date-time' };
    case 'string (enum)':
      return { type: 'string' };
    case 'string[]':
      return { type: 'array', items: { type: 'string', ...(items && { enum: items }) } };
    case 'string':
    case 'number':
    case 'boolean':
    case 'object':
      return { type };
    default:
      throw new Error(`Unknown schema type: ${type}`);
  }
}

function fieldSchema(field) {
  const [type, nullable] = field.type.split(' | ');
  if (nullable && nullable !== 'null') throw new Error(`Unknown schema modifier: ${field.type}`);
  const values = field.enumValues ?? field.enum;
  const schema = field.children?.length ? objectSchema(field.children) : typeSchema(type, values);
  if (values?.length && schema.type !== 'array') schema.enum = nullable ? [...values, null] : values;
  if (nullable) schema.type = [schema.type, 'null'];
  if (field.description) schema.description = rewriteLinks(field.description);
  if (field.descriptionLink) {
    const { label, path } = field.descriptionLink;
    schema.description = [schema.description, `[${label}](${rewriteLinks(path)})`].filter(Boolean).join(' ');
  }

  // These fixed values are marked "Must be:" in the OAuth request fields.
  // Use examples so users can switch environments without a sandbox-only constraint.
  const fixedValue = field.description?.match(/^Must be: (.+)$/)?.[1];
  if (fixedValue) schema.examples = [fixedValue];
  return schema;
}

function objectSchema(fields) {
  const required = fields.filter((field) => field.required).map((field) => field.name);
  return {
    type: 'object',
    properties: Object.fromEntries(fields.map((field) => [field.name, fieldSchema(field)])),
    ...(required.length > 0 && { required }),
  };
}

function requestBody(page, fields) {
  const model = objectSchema(fields);
  const signature = JSON.stringify(model);
  let name = requestModels.get(signature);
  if (!name) {
    name = page.id.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('') + 'Request';
    requestModels.set(signature, name);
    schemas[name] = model;
  }
  return {
    ...(model.required && { required: true }),
    content: { 'application/json': { schema: { $ref: `#/components/schemas/${name}` } } },
  };
}

function operationParameters(page, path) {
  const parameters = page.content.flatMap((section) => {
    if (section.type !== 'parameter' && section.type !== 'headers') return [];
    const location = {
      'Path Parameters': 'path',
      'Query Parameters': 'query',
      'Required Header': 'header',
      'Required Headers': 'header',
    }[section.content] ?? (section.type === 'headers' ? 'header' : undefined);
    if (!location) throw new Error(`Unknown parameter section on ${page.id}: ${section.content}`);
    return section.parameterData
      // OpenAPI uses security and media types for these headers.
      .filter(({ name }) => location !== 'header' || !/^(authorization|accept|content-type)$/i.test(name))
      .map(({ name, required, description, example, ...field }) => ({
        name,
        in: location,
        required,
        description: rewriteLinks(description),
        schema: fieldSchema(field),
        ...(example !== undefined && { example }),
      }));
  });
  const placeholders = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]).sort();
  const documented = parameters.filter((param) => param.in === 'path').map((param) => param.name).sort();
  if (JSON.stringify(placeholders) !== JSON.stringify(documented)) {
    throw new Error(`Path parameters do not match ${page.id}: ${path}`);
  }
  return parameters;
}

function operationResponses(page) {
  const responses = {};
  for (const { responseData } of page.content) {
    if (!responseData) continue;
    const { status, description, example } = responseData;
    if (responses[status]) throw new Error(`Duplicate ${status} response on ${page.id}`);
    responses[status] = { description };
    if (status === 204 || example === undefined) continue;

    // The source documents example payloads. It does not specify all response fields.
    const type = example === null ? 'null' : Array.isArray(example) ? 'array' : typeof example;
    responses[status].content = { 'application/json': { schema: { type }, example } };
  }
  return responses;
}

for (const { title, pages } of version.tabs['api-reference']) {
  if (pages.some((page) => page.content.some((section) => section.endpointData))) tags.push({ name: title, description: title + ' reference.' });
  for (const page of pages) {
    const endpoints = page.content.flatMap(({ endpointData }) => endpointData ? [endpointData] : []);
    if (endpoints.length === 0) continue;
    if (endpoints.length !== 1) throw new Error(`Expected one endpoint on ${page.id}`);
    const endpoint = endpoints[0];
    const method = endpoint.method.toLowerCase();
    const path = endpoint.path;
    const pathItem = paths[path] ??= {};
    if (pathItem[method]) throw new Error(`Duplicate endpoint: ${endpoint.method} ${path}`);

    const descriptions = [...new Set([page.description, endpoint.description].filter(Boolean))];
    const operation = {
      operationId: page.id,
      summary: page.title,
      description: rewriteLinks(descriptions.join('\n\n')),
      tags: [title],
    };
    if (endpoint.noAuth) operation.security = [];
    if (endpoint.baseUrl === authServers[0].url) operation.servers = authServers;
    else if (endpoint.baseUrl) operation.servers = [{ url: endpoint.baseUrl }];
    else if (endpoint.sandboxOnly) operation.servers = [apiServers[0]];

    const parameters = operationParameters(page, path);
    if (parameters.length) operation.parameters = parameters;
    const fields = page.content.flatMap((section) => section.schemaData ?? []);
    if (!endpoint.noBody && fields.length) operation.requestBody = requestBody(page, fields);
    operation.responses = operationResponses(page);
    pathItem[method] = operation;
  }
}

const spec = {
  openapi: '3.1.0',
  info: { title: 'Rojifi API', version: version.version },
  servers: apiServers,
  tags,
  security: [{ bearerAuth: [] }],
  paths,
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        description: 'Use the access token issued by the Rojifi Auth server for the selected environment.',
      },
    },
    schemas,
  },
};
const output = new URL('../openapi.json', import.meta.url);
const json = JSON.stringify(spec, null, 2) + '\n';
if (check) {
  if (await readFile(output, 'utf8') !== json) throw new Error('openapi.json is out of date.');
} else {
  await writeFile(output, json);
}
console.log(`${Object.values(paths).reduce((count, methods) => count + Object.keys(methods).length, 0)} operations, ${Object.keys(schemas).length} request schemas`);
