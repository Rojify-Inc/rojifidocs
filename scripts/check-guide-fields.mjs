import { readFileSync, readdirSync } from 'node:fs';

const spec = JSON.parse(readFileSync(new URL('../api-reference/openapi.json', import.meta.url)));
const guides = new URL('../guides/', import.meta.url);
const apiHosts = new Set(spec.servers.map(({ url }) => new URL(url).host));
const operations = Object.entries(spec.paths).map(([route, methods]) => ({
  methods,
  pattern: new RegExp('^' + route.split('/').map((segment) => {
    if (segment.startsWith('{') && segment.endsWith('}')) return '[^/]+';
    return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/') + '$'),
}));

let checked = 0;
let hasErrors = false;

for (const name of readdirSync(guides, { recursive: true }).filter((file) => file.endsWith('.mdx'))) {
  const guide = readFileSync(new URL(name, guides), 'utf8');
  for (const fence of guide.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm)) {
    const code = fence[1];
    // Read Python's HTTP method from the call, including calls split across lines.
    // Do this first: a request body can itself contain a field named "method".
    const pythonMethod = /^```python\b/.test(fence[0])
      ? code.match(/\brequests\s*\.\s*(get|post|put|patch|delete|head|options)\s*\(/i)?.[1]
      : undefined;
    const explicitMethod = code.match(/(?:--request|-X)\s+['"]?([A-Z]+)|\bmethod:\s*['"]([A-Z]+)['"]/);
    const method = (pythonMethod ?? explicitMethod?.[1] ?? explicitMethod?.[2] ??
      code.match(/\brequests\.(get|post|put|patch|delete|head|options)\s*\(/i)?.[1] ??
      code.match(/CURLOPT_CUSTOMREQUEST\s*=>\s*['"]([A-Z]+)['"]/)?.[1] ??
      (/CURLOPT_POST\s*=>\s*true|CURLOPT_POSTFIELDS\s*=>/.test(code) ? 'POST' : undefined) ??
      (/\s(?:--data(?:-\w+)?|-d|--form|-F)\s/.test(code) ? 'POST' : 'GET')).toLowerCase();

    // Replace interpolations before URL extraction: Python expressions can contain quotes.
    const normalizedCode = code.replace(/\$?\{[^}\n]+\}/g, 'sample-id');
    for (const match of normalizedCode.matchAll(/https?:\/\/[^\s"'`<>]+/g)) {
      const url = new URL(match[0].replace(/\$\{[^}]+\}/g, 'sample-id'));
      if (!apiHosts.has(url.host)) continue;

      const versionPrefix = spec.servers
        .map(({ url: server }) => new URL(server))
        .find((server) => server.host === url.host && url.pathname.startsWith(server.pathname + '/'));
      const path = versionPrefix ? url.pathname.slice(versionPrefix.pathname.length) : url.pathname;
      const matches = operations.filter(({ pattern }) => pattern.test(path));
      const exact = spec.paths[path];
      if (!versionPrefix || !(exact ? exact[method] : matches.some(({ methods }) => methods[method]))) {
        const line = guide.slice(0, fence.index).split('\n').length;
        console.error(`guides/${name}:${line} ${method.toUpperCase()} ${url.pathname} is absent from OpenAPI`);
        hasErrors = true;
      }
      checked++;
    }
  }
}

if (!checked) throw new Error('No public API URLs found in guide code samples.');
if (hasErrors) process.exitCode = 1;
else console.log(`Checked ${checked} guide requests against OpenAPI.`);
