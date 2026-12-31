// @ts-check
import { expect, test } from '@playwright/test';

import {
  getInstanceAccountDomain,
  resolveFullAcct,
} from '../src/utils/store-utils.js';

function setInstances(instances) {
  const data = new Map([['instances', JSON.stringify(instances)]]);
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    clear: () => data.clear(),
  };
}

test.describe('getInstanceAccountDomain()', () => {
  test('prefers accountDomain (camelCase from masto) for GoToSocial split-domain servers', () => {
    setInstances({
      'social.example.org': {
        domain: 'social.example.org',
        accountDomain: 'example.org',
      },
    });
    expect(getInstanceAccountDomain('social.example.org')).toBe('example.org');
    expect(getInstanceAccountDomain('SOCIAL.EXAMPLE.ORG')).toBe('example.org');
  });

  test('supports snake_case account_domain when present in stored instance info', () => {
    setInstances({
      'social.example.org': {
        domain: 'social.example.org',
        account_domain: 'example.org',
      },
    });
    expect(getInstanceAccountDomain('social.example.org')).toBe('example.org');
  });

  test('falls back to info.domain (Mastodon LOCAL_DOMAIN) and strips scheme/trailing slashes', () => {
    setInstances({
      'web.example.org': {
        domain: 'https://example.org/',
      },
    });
    expect(getInstanceAccountDomain('web.example.org')).toBe('example.org');
  });

  test('falls back to the login host when instance info is missing', () => {
    setInstances({});
    expect(getInstanceAccountDomain('mastodon.social')).toBe('mastodon.social');
    expect(getInstanceAccountDomain('')).toBe('');
  });
});

test.describe('resolveFullAcct()', () => {
  test('appends the account domain for local accounts and keeps remote accts intact', () => {
    setInstances({
      'social.example.org': {
        domain: 'social.example.org',
        accountDomain: 'example.org',
      },
    });
    expect(resolveFullAcct('alice', 'social.example.org')).toBe(
      'alice@example.org',
    );
    expect(resolveFullAcct('bob@other.example', 'social.example.org')).toBe(
      'bob@other.example',
    );
    expect(resolveFullAcct('', 'social.example.org')).toBe('');
  });
});
