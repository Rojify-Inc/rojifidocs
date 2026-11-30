# Rojifi API documentation instructions

- Run `npx -y mint@latest instructions` before you change Mintlify content or settings.
- Edit guides and changelog entries in MDX. Mintlify generates the API Reference from `api-reference/openapi.json`. The `docs.json` file controls navigation and site settings.
- Sync the API contract with `node scripts/sync-openapi.mjs ../rojifiapi origin/staging`. Fetch the staging branch in that checkout first. Use Node.js 22.18 or later. Change the contract in the API repository, then sync it to this repository.
- Preview with `npx -y mint@latest dev`. Run `npx -y mint@latest validate` and `npx -y mint@latest broken-links` before you push. Run `node scripts/check-guide-fields.mjs` to check guide examples.
- The connected Mintlify project deploys from `main`.

## Production release checklist

- After production release approval, update `scripts/sync-openapi.mjs` to include the production server from the source contract. Run the sync script and verify both server options in the API Reference.
- Update Introduction and Authentication with the production base, `roji_live_` keys, and the live-key IP allowlist rule for `money:write`.
- Add a production release entry to `changelog/releases.mdx` and run the docs checks.
