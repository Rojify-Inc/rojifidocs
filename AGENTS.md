# Rojifi API documentation instructions

- Run `npx -y mint@latest instructions` before you change Mintlify content or settings.
- Edit guides, SDK pages, and changelog entries in MDX. The endpoint MDX files link to the operations in `openapi.json`. The `docs.json` file controls navigation and site settings.
- Keep the endpoint methods, paths, environments, and authentication consistent with the documented API. Use active voice and sentence case headings.
- Regenerate `openapi.json` with `node scripts/docs-ts-to-openapi.mjs` using Node.js 22.18 or later. The script reads `../documentation/src/data/docs.ts` by default. Pass a different source file as the first argument if needed. Add `--check` to compare the generated output with the current file.
- Preview with `npx -y mint@latest dev`. Run `npx -y mint@latest validate` and `npx -y mint@latest broken-links` before you push.
- The connected Mintlify project deploys from `main`.
