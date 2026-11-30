# Rojifi API documentation

The guides and changelog use MDX. Mintlify generates the API Reference from `api-reference/openapi.json`. The `docs.json` file controls navigation and site settings.

The guides cover the sandbox public API and link to the generated API Reference.

## Sync the API reference

Use Node.js 22.18 or later. Fetch the staging branch in a checkout of `Rojify-Inc/rojifiapi`, then run:

```sh
node scripts/sync-openapi.mjs ../rojifiapi origin/staging
```

Omit the Git ref to read the source file from the checkout's working tree. The script validates the public copy before it replaces `api-reference/openapi.json`. It publishes the sandbox server from the source contract. It excludes the staff-only extension and repairs three stale references on the sandbox deposit simulation endpoint. Update the groups in `docs.json` when the source adds, removes, or moves operations.

## Preview and validate

Run these commands from the repository root:

```sh
npx -y mint@latest dev
npx -y mint@latest validate
npx -y mint@latest broken-links
node scripts/check-guide-fields.mjs
```

Run all three checks before pushing. The connected Mintlify project deploys from `main`.

## Production release checklist

- After production release approval, update `scripts/sync-openapi.mjs` to include the production server from the source contract. Run the sync script and verify both server options in the API Reference.
- Update Introduction and Authentication with the production base, `roji_live_` keys, and the live-key IP allowlist rule for `money:write`.
- Add a production release entry to `changelog/releases.mdx` and run the docs checks.
