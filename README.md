# Rojifi API documentation

The guides, SDK pages, and changelog use MDX. Mintlify generates the API Reference from `api-reference/openapi.json`. The `docs.json` file controls navigation and site settings.

The guides describe the legacy integration. Links to the legacy API Reference open the legacy site, where readers can select the endpoint in the sidebar.

## Sync the API reference

Use Node.js 22.18 or later. Fetch the staging branch in a checkout of `Rojify-Inc/rojifiapi`, then run:

```sh
node scripts/sync-openapi.mjs ../rojifiapi origin/staging
```

Omit the Git ref to read the source file from the checkout's working tree. The script validates the public copy before it replaces `api-reference/openapi.json`. It keeps the source server URLs. It excludes the staff-only extension and repairs three stale references on the sandbox deposit simulation endpoint. Update the groups in `docs.json` when the source adds, removes, or moves operations.

## Preview and validate

Run these commands from the repository root:

```sh
npx -y mint@latest dev
npx -y mint@latest validate
npx -y mint@latest broken-links
```

Run both checks before pushing. The connected Mintlify project deploys from `main`.
