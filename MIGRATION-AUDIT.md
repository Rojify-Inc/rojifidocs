# Rojifi Mintlify migration audit

Source API commit: `3e9e9fb0beca92603773e5b8b60f7fdfbfd8b6c0` on `rojifiapi` staging.
Legacy documentation commit: `67057009b03b5813916d6670d486201f2fe9829c`.

The source directory is named `public-api-v0`. The contract identifies itself as Rojifi public API v1, version 0.6.0. It declares `https://sandbox.rojifi.com/v1` and `https://api.rojifi.com/v1` (at release). The router also mounts at `/api/v0` as a deprecated alias. The staging API standard is a draft. The tables below distinguish the tested contract from statements that require confirmation.

## Legacy endpoints with no direct match (31)

Compared the HTTP method and route after removing the old API base prefix and normalizing path parameter names. 11 of 42 old routes match on that basis. A route match does not establish compatibility of its request, response, or function.

| Legacy group | Page | Legacy operation |
| --- | --- | --- |
| Authentication | Generate Access Token | `POST /oauth/token` |
| Current Tenant | Get Current Tenant | `GET /api/v1/current-tenant` |
| Current Tenant | Get Webhooks Configuration | `GET /api/v1/current-tenant/webhook-config` |
| Current Tenant | Update Webhooks Configuration | `PATCH /api/v1/current-tenant/webhook-config` |
| Current Tenant | Get Balances | `GET /api/v1/current-tenant/balances` |
| Current Tenant | Get Crypto Deposit Instructions | `GET /api/v1/current-tenant/crypto-instruction/{network}/{asset}` |
| Customer | Generate Onboarding Link | `POST /v1/customers/kyb-links` |
| Customer | Update Customer | `PUT /api/v1/customers/{id}` |
| Customer | Delete Customer | `DELETE /api/v1/customers/{id}` |
| Customer | Add Associated Person | `POST /api/v1/customers/{id}/associated-persons` |
| Customer | Get Associated Person | `GET /api/v1/customers/{id}/associated-persons/{personId}` |
| Customer | Update Associated Person | `PUT /api/v1/customers/{id}/associated-persons/{personId}` |
| Customer | Delete Associated Person | `DELETE /api/v1/customers/{id}/associated-persons/{personId}` |
| Customer | Add Associated Entity | `POST /api/v1/customers/{id}/associated-entities` |
| Customer | Get Associated Entity | `GET /api/v1/customers/{id}/associated-entities/{entityId}` |
| Customer | Update Associated Entity | `PUT /api/v1/customers/{id}/associated-entities/{entityId}` |
| Customer | Delete Associated Entity | `DELETE /api/v1/customers/{id}/associated-entities/{entityId}` |
| Customer | Add Additional Customer Document | `POST /api/v1/customers/{id}/documents/additional` |
| Customer | Remove Customer Document | `DELETE /api/v1/customers/{id}/documents/{documentId}` |
| Simulations | Change Customer Status | `POST /api/v1/customers/{id}/simulate` |
| Simulations | Mint Rojifi Token | `POST /api/v1/wallets/simulate-balance` |
| Exchange Rates | Get Exchange Rates | `GET /api/v1/exchange-rates` |
| Lists | Get List of Countries | `GET /api/v1/lists/countries` |
| Wallets | Create a New Wallet | `POST /api/v1/wallets` |
| Wallets | Get Wallet Balances | `GET /api/v1/wallets/{walletId}/balance` |
| External Accounts | Create External Account | `POST /api/v1/external-accounts` |
| External Accounts | Update External Account | `PUT /api/v1/external-accounts/{id}` |
| External Accounts | Get All External Accounts | `GET /api/v1/external-accounts` |
| External Accounts | Get Single External Account | `GET /api/v1/external-accounts/{id}` |
| Transfers | Calculate Transfer Quote | `POST /api/v1/transfers/quote` |
| Transfers | Create Internal Transfer | `POST /api/v1/internal-transfers` |

Some public operations serve related purposes. These include `GET /balances`, `PATCH /customers/{id}`, `/beneficiaries`, `/webhooks`, `POST /quotes`, and `POST /transfers`. Each has its own contract.

## Guide statements that differ from the public contract

| Guide and lines | Legacy statement or example | Public contract or review item |
| --- | --- | --- |
| `guides/introduction.mdx:10,56–59,65–69` | Old sandbox API and separate Auth hosts. Sandbox and production have identical behavior. Both environments are available. | The spec uses the two `/v1` bases above and marks production at release. Deposit simulators require staging and a sandbox key. The production release readiness note records a hold. |
| `guides/introduction.mdx:14–21,29–35,82` | SWIFT, SEPA and local rails, customer-created blockchain wallets, USDC/USDT settlement, more than 30 currencies, generic FX rates and bank External Accounts. Transfers can pay an external bank and transactions accept wallet, customer, type and status filters. | The contract exposes a currency catalogue, wallet reads, quotes, beneficiaries, internal transfers, and separate payout orders. The currency catalogue names NGN, USD, EUR and GBP for wallets and CNY for payout pricing. `GET /transactions` documents `limit` and `page`. |
| `guides/introduction.mdx:25,37–63,79–81` | All calls require a 24-hour Auth0 token. Generate it with a password-realm grant, API key and API secret. Inspect the tenant with `GET /api/v1/current-tenant`. All operations use JSON and IDs are UUIDs. | Use the tenant API key directly as a bearer credential. `GET /health` is public. There is no token exchange or current-tenant route. The contract uses typed public IDs for migrated resources, multipart document upload, and PDF receipts. Several write operations require `Idempotency-Key`. |
| `guides/authentication.mdx:6–70,78–86` | A separate Auth0 service needs `client_id`, key, secret, realm, audience and a token request. The response has `access_token`, `token_type` and `expires_in`. Renew the JWT every 24 hours or after a 401 and send it on every call. Sandbox and production use the listed Auth hosts. | The contract has scoped `roji_test_` and `roji_live_` API keys, a public health check and no OAuth endpoints, tokens or timed renewal flow. Live `money:write` keys need an IP allowlist. |
| `guides/webhooks-overview.mdx:6–44` | One disabled configuration spans products. PATCH the tenant configuration with `enabled`, a caller-supplied `sharedSecret`, and `webhookTypes` of Transaction, Document, ExternalAccount or Identity. A delivery needs HTTP 200 in three seconds and is retried whenever that does not happen. | Create or update endpoint records at `/webhooks`, using `url`, `events` and `status`. The event catalogue has customer, deposit, payout, beneficiary and test events. The contract accepts 2xx, documents retries for up to 72 hours and does not state the three-second deadline. |
| `guides/webhooks-overview.mdx:48–97` | Verify a Base64 HMAC over the raw body with a supplied secret in `X-Rojifi-WebHook-Hmac`. The example uses `type: Transaction`, `event`, `timestamp`, a UUID and a numeric amount. | `Rojifi-Signature` carries a timestamp and hex signature over timestamp plus raw body. Use the dedicated endpoint secret and account for rotation overlap. The event uses `id`, `object`, `type`, `environment`, `created_at` and typed `data`. |
| `guides/webhooks-events.mdx:6–210` | All events use UUIDs, `tenantId`, `action`, `resourceId`, `resourceType`, `createdAtUtc`, and `changes`. Identity and Document use Create/Update deltas. Transaction deltas contain payment IDs, title-case statuses, return codes and on-chain hashes. Subscriptions use the resource types. | The contract defines stable `evt_` IDs, named event types, and per-resource snapshots. It has no Identity, Document, Transaction or ExternalAccount event type and does not specify those delta fields. |
| `guides/onboarding-customers.mdx:6–224` | Direct KYB requires separate associated-person and associated-entity operations, liveness flags, optional Base64 identity uploads and a verification URL. Customer creation uses a flat business/compliance payload and returns `customerId`. The page also offers a hosted onboarding link. | The contract creates a customer with `externalReference`, `type`, `email` and nested `profile` and returns a customer envelope. It has no per-person, per-entity, liveness or hosted onboarding-link route. |
| `guides/onboarding-customers.mdx:228–376` | Upload Base64 JSON with `fileType`, `fileName` and `fileBlob`, including nine document types and two conditional liveness files. Submit changes the status to `UnderReview`. The simulator can set Approved or Rejected. Poll a flat customer payload for the four listed states and then create a wallet. | Upload one multipart `file` with `documentType`, up to 20 MiB. The contract does not specify the listed required document set or the four-state sequence. It has no status simulator or client wallet-create operation. Customer reads use an envelope and a different profile, status and document shape. |
| `guides/onboarding-customers.mdx:378–418` | Identity webhook samples use `resourceId`, `changes.complianceStatus` and `changes.rejectionReasons`. | Customer events carry the customer snapshot shape under `data`, with named customer event types and `review_status` / `verification_status`. |
| `guides/onboarding-links.mdx:6–89` | Generate a hosted link with business name, email, `withLivenessCheck` and `redirectUri`. It returns `link`, captures KYB, redirects the customer, and supplies an ID. Poll for the four stated statuses or simulate a status change. | The published contract has no link-creation, liveness, redirect, or status simulation route. Customer reads use a public ID and an envelope. They do not specify these four statuses. |
| `guides/onboarding-links.mdx:93–133` | Identity webhook examples include Approved, Rejected and rejection reasons in `changes`. | The contract uses `customer.verified` and `customer.rejected` snapshots, with a different envelope and field names. |
| `guides/crypto-wallet.mdx:6–100` | Create a wallet with `customerId` and chain, with one wallet per network and a 409 for duplicates. Create and get wallet return blockchain deposit addresses for Ethereum, Tron and their test networks. | The public contract has wallet reads and deposit-account operations. It has no `POST /wallets` and the wallet schema has no chain, address, `cryptoDepositInstructions`, or one-wallet-per-network rule. |
| `guides/crypto-wallet.mdx:101–169` | Mint tokens to a wallet address using chain and token type. Read `/wallets/{walletId}/balance` for one token/network balance entry. | The contract has a sandbox deposit simulator with deposit and ledger semantics. It does not mint tokens to chain addresses. `GET /balances` and wallet reads show wallet amounts and balance states for currencies. |
| `guides/crypto-wallet.mdx:170–262` | Send to an arbitrary on-chain address with `source`, `destination.toAddress`, network, amount, customer and payment purpose. The response has `transactionId` and title-case New, Processing, Completed or Failed. | `POST /transfers` is an internal ledger move with direction and customer IDs. The contract has no on-chain withdrawal operation. Current transaction reads use typed IDs and different amount, status and response shapes. |
| `guides/crypto-wallet.mdx:263–334` | Withdrawal and deposit examples use Transaction events, `resourceId`, `changes`, title-case statuses and an on-chain transaction hash. | Deposit events use `deposit.received`, `deposit.successful`, and `deposit.failed` with a deposit snapshot and amount. No public crypto withdrawal event or on-chain transaction hash is documented. |
| `guides/pobo-swift-payment.mdx:6–84` | POBO SWIFT sends the customer as wire originator using a funded crypto wallet. Register a bank External Account with a nested `swift` object, account number or IBAN, BIC and optional `domesticUsd`. | The contract exposes beneficiaries and a payout corridor. It does not document this POBO/crypto funding flow or `/external-accounts`; beneficiary field names and request shapes differ. |
| `guides/pobo-swift-payment.mdx:86–209` | Send a SWIFT wire through `/transfers` with a saved `externalAccountId` or an inline `receiver`. Supply either `receiverAmount` or crypto `amount`, and include Base64 supporting documents. | The public transfer is internal. Public payout admission requires an accepted quote and USD source, supports a beneficiary or an accepted bank snapshot, and reserves a queued order. The schemas do not include the old inline receiver, amount selection or document fields. Execute stays with Operations. |
| `guides/pobo-swift-payment.mdx:210–300` | Poll using the old transaction ID and flat response. Expect New, Processing, Completed or Failed and Transaction webhook deltas with `resourceId`. | The public contract defines canonical transaction envelopes and named payout lifecycle events with structured monetary snapshots. |
| `guides/swift-payments-use-case.mdx:6–288` | Create a flat KYB record or hosted link. Add associated people and entities. Send JSON Base64 documents and liveness files. Simulate an approval and watch old Identity events. | The public contract has nested customer profiles, a multipart document operation and customer events. It does not define the hosted link, associated subresources, liveness workflow, simulation or old Identity event payload. |
| `guides/swift-payments-use-case.mdx:290–384` | Create a blockchain wallet, mint crypto, fetch token/network balance and move funds between a customer wallet and a tenant wallet. Deposit arrives as a Transaction event. | The public API has wallet reads and sandbox deposit simulation. Internal transfer directions are tenant-to-customer and customer-to-customer. Customer-to-tenant is unavailable. The public deposit event uses a deposit snapshot. |
| `guides/swift-payments-use-case.mdx:386–629` | Send a SWIFT wire with an inline beneficiary or an External Account through Create Transfer. Use Transfer Quote and poll the old transaction response. The webhook example uses Transaction and legacy field names. | The contract separates quotes, beneficiaries, internal transfers and payout admission. Payout admission requires a quote, USD source and idempotency. Public transaction and payout-event payloads differ. |
| `guides/compliance.mdx:27–38` | Submit consent date and IP as top-level `termsOfServiceAcceptance`. | The public customer input does not define that field. Confirm the consent mechanism with Compliance. The contract does not settle the general legal or jurisdiction claims in this guide. |
| `guides/stablecoins-blockchains.mdx:6–17` | Ethereum/Tron USDC/USDT are active, seven other chains are coming, and the same assets and chains work with GlobalConnect. | The public contract has no chain support matrix or GlobalConnect operation. The public currency catalogue does not offer stablecoin deposits. |
| `guides/settlement-currencies.mdx:6–20` | EUR, GBP, AUD, CNY, SGD, JPY, NZD, CHF and HKD are active POBO SWIFT settlement currencies. | This table is outside the public API contract. The documented China payout quote uses CNY for pricing and USD for delivery. |
| `guides/state-codes.mdx:6–18` | Send only the ISO 3166-2 subdivision suffix in every KYC address. | The public Address schema accepts a `state` string and does not specify a universal suffix-only validation rule. Confirm the restriction before relying on it for this contract. |
| `sdks/*.mdx` | Package installation and API-key setup examples, including `sk_test_...` placeholders and customer-list calls. | The public contract names the `roji_test_` and `roji_live_` key prefixes. The spec does not establish which SDK packages or SDK interfaces are supported. |

## Rewrite outcome

- Rewrote Overview, Authentication, Customers and onboarding, Customer compliance, Webhook delivery, and Webhook events from the v1 contract and API source.
- Added Wallets, deposit accounts, and deposits, Quotes, transfers, swaps, and payouts, Balances and transactions, Sandbox testing, and the v1 sandbox changelog entry.
- Removed the seven legacy guides on hosted onboarding, crypto wallets, POBO SWIFT, settlement currencies, stablecoins and chains, SWIFT use cases, and state codes. Redirects lead to the current guide when one covers a related task.
- Removed the eight SDK pages and the SDK navigation as directed by the owner. Registry searches are outside the final scope, and this audit makes no claim about package availability.
- Kept all 55 generated API operations. The sync script publishes the sandbox server only. The API routing alias remains documented as deprecated.

Guide facts were checked against `rojifiapi` staging commit `6ef759fb710fe0cb042cb8e155572c09743c83e0`. The source contract keeps its original production server entry. The published copy filters it during sync.

## Owner decisions

- **Production access.** Release approval controls when to publish the production base and live-key instructions. The release checklist is in AGENTS.md and README.md.
- **Consent.** The public customer request has no consent field. Any consent collection process remains a product and compliance decision. The old terms acceptance payload and general legal and jurisdiction claims were removed.
- **Customer review requirements.** A universal document list, a universal address subdivision format and a fixed review sequence are outside the confirmed public contract. Publish jurisdiction-specific rules or address normalization only after the product defines them.
- **Settlement currencies and rails.** The wallet catalogue and China pricing and delivery rules are confirmed. The old multi-currency settlement table, generic SWIFT, SEPA and local-rail availability, and payment timing claims need separate product confirmation. Legacy USD deposit instructions are test data.
- **Chains and assets.** A public stablecoin or blockchain support matrix, network roadmap, and GlobalConnect coverage are outside the public customer and wallet contract. Staff execution asset selections do not establish public chain support.
- **Tenant limits.** Payout and swap admission limits depend on service configuration. The public currency catalogue does not provide a tenant's effective limits.
