# Rojifi API documentation instructions

- Run `npx -y mint@latest instructions` before you change Mintlify content or settings.
- Edit guides, SDK pages, and changelog entries in MDX. Mintlify generates the API Reference from `api-reference/openapi.json`. The `docs.json` file controls navigation and site settings.
- Sync the API contract with `node scripts/sync-openapi.mjs ../rojifiapi origin/staging`. Fetch the staging branch in that checkout first. Use Node.js 22.18 or later. Change the contract in the API repository, then sync it to this repository.
- Preview with `npx -y mint@latest dev`. Run `npx -y mint@latest validate` and `npx -y mint@latest broken-links` before you push.
- The connected Mintlify project deploys from `main`.
