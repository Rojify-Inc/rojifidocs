# Rojifi API documentation

This repository contains the Rojifi public API documentation for Mintlify. The guides, SDK pages, and changelog use MDX. The endpoint MDX files link to operations in `openapi.json`. The `docs.json` file controls navigation and site settings.

## Regenerate the API reference

Use Node.js 22.18 or later. Clone [Rojify-Inc/documentation](https://github.com/Rojify-Inc/documentation) next to this repository, then run:

```sh
node scripts/docs-ts-to-openapi.mjs
```

To use a different source checkout, pass its `src/data/docs.ts` path as the first argument. Add `--check` to check whether the committed OpenAPI file matches the source without rewriting it. Commit changes to the API reference navigation and endpoint MDX files when you add, remove, or rename an operation.

## Preview and validate

Run these commands from the repository root:

```sh
npx -y mint@latest dev
```

Run both checks before pushing:

```sh
npx -y mint@latest validate
npx -y mint@latest broken-links
```

The connected Mintlify project deploys from `main`.
