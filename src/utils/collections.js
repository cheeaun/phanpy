import { getAPIVersions, getCurrentInstanceConfiguration } from './store-utils';

export const COLLECTIONS_LIMIT = 80;

const DEFAULT_COLLECTION_LIMITS = {
  maxItems: 25,
  maxNameLength: 40,
  maxDescriptionLength: 100,
};

export function isSupported() {
  return getAPIVersions()?.mastodon >= 10;
}

export function getCollectionLimits() {
  const collections = getCurrentInstanceConfiguration()?.collections;
  return {
    maxItems: collections?.maxItems ?? DEFAULT_COLLECTION_LIMITS.maxItems,
    maxNameLength:
      collections?.maxNameLength ?? DEFAULT_COLLECTION_LIMITS.maxNameLength,
    maxDescriptionLength:
      collections?.maxDescriptionLength ??
      DEFAULT_COLLECTION_LIMITS.maxDescriptionLength,
  };
}

export function canAccountBeAdded(account) {
  return ['automatic', 'manual'].includes(
    account?.featureApproval?.currentUser,
  );
}

export function canAccountBeAddedByFollowers(account) {
  const fa = account?.featureApproval;
  return (
    fa?.automatic?.includes('followers') || fa?.manual?.includes('followers')
  );
}
