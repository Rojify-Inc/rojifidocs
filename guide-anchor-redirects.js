// Mintlify redirects the old paths in docs.json. The browser carries their
// fragments across the redirect, so use those fragments to find moved sections.
(() => {
  const destinations = {
    '/guides/get-started/overview': {
      'resource-ids-and-amounts': '/guides/core-concepts/ids-and-amounts',
      'response-formats-and-pagination': '/guides/core-concepts/pagination',
      idempotency: '/guides/core-concepts/idempotency',
      'errors-and-rate-limits': '/guides/core-concepts/errors-and-rate-limits',
    },
    '/guides/customers/create-a-customer': {
      'create-a-customer': '/guides/customers/create-a-customer',
      'update-the-profile-and-upload-documents': '/guides/customers/documents-and-review#upload-evidence',
      'submit-and-monitor-review': '/guides/customers/documents-and-review#submit',
    },
    '/guides/wallets-and-deposits/wallets-and-currencies': {
      'wallets-and-currencies': '/guides/wallets-and-deposits/wallets-and-currencies',
      'sandbox-deposit-accounts': '/guides/wallets-and-deposits/deposit-accounts',
      'simulate-and-track-a-deposit': '/guides/wallets-and-deposits/deposits',
    },
    '/guides/move-money/quotes': {
      quotes: '/guides/move-money/quotes',
      'internal-transfers': '/guides/move-money/transfers',
      swaps: '/guides/move-money/swaps',
      'china-payouts': '/guides/move-money/payouts',
    },
    '/guides/balances-and-transactions/balances': {
      'look-up-transactions': '/guides/balances-and-transactions/transactions-and-receipts',
      'download-a-receipt': '/guides/balances-and-transactions/transactions-and-receipts#payout-receipts',
    },
    '/guides/webhooks/set-up-webhooks': {
      'register-an-endpoint': '/guides/webhooks/set-up-webhooks',
      'verify-the-signature': '/guides/webhooks/verify-signatures',
      'retries-ordering-and-replay': '/guides/webhooks/retries-and-replay',
      'customer-events': '/guides/webhooks/event-types/customer-events',
      'deposit-events': '/guides/webhooks/event-types/deposit-events',
      'beneficiary-events': '/guides/move-money/pay-a-receiver-in-china#3-wait-for-readiness',
      'payout-events': '/guides/webhooks/event-types/payout-events',
      'test-event': '/guides/webhooks/event-types/test-event',
    },
  };

  function moveLegacyAnchor() {
    const { pathname, search, hash } = window.location;
    const anchor = hash.slice(1);
    const sections = destinations[pathname];
    let destination = sections && Object.hasOwn(sections, anchor) ? sections[anchor] : null;
    if (!destination && pathname === '/guides/webhooks/set-up-webhooks') {
      const event = /^(customer|deposit|payout)-[a-z_]+$/.exec(anchor);
      if (event) destination = `/guides/webhooks/event-types/${event[1]}-events${hash}`;
      if (/^beneficiary-[a-z_]+$/.test(anchor)) {
        destination = '/guides/move-money/pay-a-receiver-in-china#3-wait-for-readiness';
      }
      if (anchor === 'ping-test') destination = `/guides/webhooks/event-types/test-event${hash}`;
    }
    if (!destination) return;

    const [path, fragment] = destination.split('#');
    window.location.replace(path + search + (fragment ? '#' + fragment : ''));
  }

  moveLegacyAnchor();
  window.addEventListener('mintlify:navigate', moveLegacyAnchor);
})();
