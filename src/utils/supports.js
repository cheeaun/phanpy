import { satisfies } from 'compare-versions';

import features from '../data/features.json' with { type: 'json' };

import {
  clearInstanceCache,
  getCurrentInstance,
  getCurrentNodeInfo,
} from './store-utils';

// Non-semver(?) UA string detection
const containPixelfed = /pixelfed/i;
const notContainPixelfed = /^(?!.*pixelfed).*$/i;
const containPleroma = /pleroma/i;
const containAkkoma = /akkoma/i;
const containPlamenu = /plamenu/i;
const containGTS = /gotosocial/i;
const platformFeatures = {
  '@mastodon/lists': notContainPixelfed,
  '@mastodon/filters': notContainPixelfed,
  '@mastodon/mentions': notContainPixelfed,
  '@mastodon/trending-hashtags': notContainPixelfed,
  '@mastodon/trending-links': notContainPixelfed,
  '@mastodon/post-bookmark': notContainPixelfed,
  '@mastodon/post-edit': notContainPixelfed,
  '@mastodon/profile-edit': notContainPixelfed,
  '@mastodon/profile-private-note': notContainPixelfed,
  '@mastodon/pinned-posts': notContainPixelfed,
  '@pixelfed/trending': containPixelfed,
  '@pixelfed/home-include-reblogs': containPixelfed,
  '@pixelfed/global-feed': containPixelfed,
  '@pleroma/local-visibility-post': containPleroma,
  '@akkoma/local-visibility-post': containAkkoma,
  '@plamenu/local-visibility-post': containPlamenu,
};

let supportsCache = {};
let versionCache = {};

// Instance data can arrive late
export function clearSupportsCache() {
  supportsCache = {};
  versionCache = {};
  clearInstanceCache();
}

const semverExtract = /^\d+\.\d+(\.\d+)?/;
const atSoftwareSlashMatch = /^@([a-z]+)\//i;

function getInstanceInfo() {
  const { version, domain } = getCurrentInstance();
  const softwareName = getCurrentNodeInfo()?.software?.name || 'mastodon';
  return { version, domain, softwareName };
}

export function versionSatisfies(version, range) {
  try {
    if (
      satisfies(version, range, {
        includePrerelease: true,
        loose: true,
      })
    ) {
      return true;
    }
  } catch (e) {}
  try {
    // E.g. "4.2.1 (compatible; Iceshrimp 2023.12.14-dev-046d237af)" is invalid semver 😅
    // This regex extracts numbers with dots out and tries again
    // Hopefully this doesn't break anything
    return satisfies(version.match(semverExtract)?.[0], range, {
      includePrerelease: true,
      loose: false,
    });
  } catch (e) {
    return false;
  }
}

export function supportsVersion(software, range, { instanceInfo } = {}) {
  try {
    instanceInfo ??= getInstanceInfo();
    const { version, softwareName = 'mastodon' } = instanceInfo;
    const key = `${software}-${softwareName}-${version}-${range}`;
    if (key in versionCache) return versionCache[key];
    return (versionCache[key] =
      supports(`@${software}`, { instanceInfo }) &&
      versionSatisfies(version, range));
  } catch (e) {
    return false;
  }
}

function supports(feature, { instanceInfo } = {}) {
  try {
    instanceInfo ??= getInstanceInfo();
    let { version, domain, softwareName = 'mastodon' } = instanceInfo;

    if (softwareName === 'hometown' || softwareName === 'plamenu') {
      // Hometown is a Mastodon fork and inherits its features
      // Plamenu reports its Mastodon compatibility version in the instance API
      softwareName = 'mastodon';
    }

    const key = `${domain}-${feature}`;
    if (supportsCache[key]) return supportsCache[key];

    if (platformFeatures[feature]) {
      return (supportsCache[key] = platformFeatures[feature].test(version));
    }

    const featureMatch = feature.match(atSoftwareSlashMatch);
    if (!featureMatch) {
      // Only software match, e.g. supports('@mastodon')
      const software = feature.replace(/^@/, '');
      return (supportsCache[key] = softwareName === software);
    }

    const range = features[feature];
    if (!range) return false;

    // '@mastodon/blah' => 'mastodon'
    const featureSoftware = featureMatch[1];

    const doesSoftwareMatch = featureSoftware === softwareName.toLowerCase();
    return (supportsCache[key] =
      doesSoftwareMatch && versionSatisfies(version, range));
  } catch (e) {
    return false;
  }
}

export default supports;
