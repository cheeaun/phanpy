import { api } from './api';
import pmem from './pmem';
import states from './states';

function normalizeAcct(acct = '') {
  return acct.toLowerCase().replace(/^@/, '');
}

function normalizeURL(url = '') {
  return url.toLowerCase().replace(/\/+$/, '');
}

function parseProfileURL(handleOrUrl) {
  const ref = normalizeURL(handleOrUrl);
  if (!/^https?:\/\/[^/]+\/@[^/]+$/.test(ref)) return null;
  const accountURL = URL.parse(ref);
  if (!accountURL) return null;
  const { hostname, pathname } = accountURL;
  const username = pathname.replace(/^\/@?/, '').replace(/\/$/, '');
  return `${username}@${hostname}`;
}

function accountMatches(account, handleOrUrl) {
  const profileAcct = parseProfileURL(handleOrUrl);
  if (profileAcct) {
    return (
      normalizeAcct(account.acct) === normalizeAcct(profileAcct) ||
      normalizeURL(account.url) === normalizeURL(handleOrUrl)
    );
  }
  return normalizeAcct(account.acct) === normalizeAcct(handleOrUrl);
}

// Resolve a handle or profile URL, falling back to search
export async function resolveAccount(handleOrUrl, { masto, authenticated }) {
  try {
    return await masto.v1.accounts.lookup({
      acct: handleOrUrl,
      skip_webfinger: false,
    });
  } catch (e) {
    const searchLimit = authenticated ? 1 : 11; // Magic number
    const result = await masto.v2.search.list({
      q: handleOrUrl,
      type: 'accounts',
      limit: searchLimit,
      resolve: authenticated,
    });
    const accountWithSameString = result.accounts.find((a) =>
      accountMatches(a, handleOrUrl),
    );
    if (accountWithSameString) {
      return accountWithSameString;
    }
    const profileAcct = parseProfileURL(handleOrUrl);
    if (profileAcct) {
      const result = await masto.v2.search.list({
        q: profileAcct,
        type: 'accounts',
        limit: searchLimit,
        resolve: authenticated,
      });
      const match = result.accounts.find((a) => accountMatches(a, handleOrUrl));
      if (match) {
        return match;
      }
    }
    // Reject so the memoized caller doesn't cache a failed lookup
    throw new Error('Account not found');
  }
}

export async function fetchAccount(id, instance) {
  const { masto } = api({ instance });
  return masto.v1.accounts.$select(id).fetch();
}

export function accountKey(id, instance) {
  return `${id}@${instance}`;
}

export function getCachedAccount(id, instance) {
  return states.accounts[accountKey(id, instance)];
}

function setCachedAccount(account, instance) {
  if (!account?.id) return;
  states.accounts[accountKey(account.id, instance)] = account;
}

function deleteCachedAccount(id, instance) {
  delete states.accounts[accountKey(id, instance)];
}

// Shared fetchers so a hover and a click reuse the same request
export const memFetchAccount = pmem(
  async (id, instance) => {
    const account = await fetchAccount(id, instance);
    if (account && memFetchAccount.cache.has([id, instance])) {
      setCachedAccount(account, instance);
    }
    return account;
  },
  { expires: 30 * 60 * 1000, maxSize: 1000 }, // 30 minutes
);

export const memResolveAccount = pmem(
  async (ref, instance) => {
    const { masto, authenticated } = api({ instance });
    const account = await resolveAccount(ref, { masto, authenticated });
    cacheAccount(account, instance);
    return account;
  },
  { expires: 30 * 60 * 1000 }, // 30 minutes
);

export function cacheAccount(account, instance) {
  if (!account?.id) return;
  memFetchAccount.cache.set([account.id, instance], Promise.resolve(account));
  setCachedAccount(account, instance);
}

// Update the ID cache after edits; handle lookups can't be mapped back, so clear them
export function refreshAccountCache(account, instance) {
  if (!account?.id) return;
  cacheAccount(account, instance);
  memResolveAccount.cache.clear();
}

export function clearAccountCaches() {
  memFetchAccount.cache.clear();
  memResolveAccount.cache.clear();
  for (const key of Object.keys(states.accounts)) {
    delete states.accounts[key];
  }
}

memFetchAccount.cache.on('delete', ({ key }) => {
  if (Array.isArray(key) && key.length >= 2) {
    deleteCachedAccount(key[0], key[1]);
  }
});
