// @ts-check
import { expect, test } from '@playwright/test';

import supports, {
  clearSupportsCache,
  supportsVersion,
  versionSatisfies,
} from '../src/utils/supports.js';

test.beforeEach(() => {
  clearSupportsCache();
});

test.describe('versionSatisfies()', () => {
  test('matches versions at or above the range', () => {
    expect(versionSatisfies('5.0.0', '>=5')).toBe(true);
    expect(versionSatisfies('5.1.2', '>=5')).toBe(true);
    expect(versionSatisfies('4.2.0', '>=4.2')).toBe(true);
  });

  test('rejects versions below the range', () => {
    expect(versionSatisfies('4.4.0', '>=5')).toBe(false);
    expect(versionSatisfies('4.1.9', '>=4.2')).toBe(false);
  });

  test('extracts a version from a non-semver string', () => {
    expect(
      versionSatisfies(
        '4.2.1 (compatible; Iceshrimp 2023.12.14-dev-046d237af)',
        '>=4.2',
      ),
    ).toBe(true);
  });

  test('returns false for unparseable versions', () => {
    expect(versionSatisfies('', '>=4.2')).toBe(false);
    expect(versionSatisfies(undefined, '>=4.2')).toBe(false);
  });
});

test.describe('supportsVersion()', () => {
  test('matches the requested software and range', () => {
    const info = { version: '5.0.0' };
    expect(supportsVersion('mastodon', '>=5', { instanceInfo: info })).toBe(
      true,
    );
    expect(supportsVersion('mastodon', '>=6', { instanceInfo: info })).toBe(
      false,
    );
  });

  test('matches GoToSocial versions', () => {
    const info = { version: '0.18.0', softwareName: 'gotosocial' };
    expect(
      supportsVersion('gotosocial', '>=0.18', { instanceInfo: info }),
    ).toBe(true);
    expect(supportsVersion('mastodon', '>=5', { instanceInfo: info })).toBe(
      false,
    );
  });

  test('does not reuse a cached result for another software', () => {
    const info = { version: '5.0.0' };
    expect(supportsVersion('mastodon', '>=5', { instanceInfo: info })).toBe(
      true,
    );
    expect(supportsVersion('gotosocial', '>=5', { instanceInfo: info })).toBe(
      false,
    );
  });
});

test.describe('supports()', () => {
  test('matches the version against the feature range', () => {
    const info = { version: '4.4.0' };
    expect(supports('@mastodon/endorsements', { instanceInfo: info })).toBe(
      true,
    );
    expect(
      supports('@mastodon/notification-bot-filter', { instanceInfo: info }),
    ).toBe(false);
  });

  test('requires the software name to match', () => {
    const info = { version: '4.4.0' };
    expect(supports('@mastodon/list-exclusive', { instanceInfo: info })).toBe(
      true,
    );
    expect(supports('@gotosocial/list-exclusive', { instanceInfo: info })).toBe(
      false,
    );
  });

  test('supports GoToSocial ranges', () => {
    expect(
      supports('@gotosocial/edit-media-attributes', {
        instanceInfo: { version: '0.18.0', softwareName: 'gotosocial' },
      }),
    ).toBe(true);
  });

  test('supports Mastodon features and local posts on Plamenu', () => {
    const instanceInfo = {
      softwareName: 'plamenu',
      version: '5.0.4 (compatible; Plamenu 0.8.0)',
    };
    expect(supports('@mastodon/annual-report', { instanceInfo })).toBe(true);
    expect(supports('@plamenu/local-visibility-post', { instanceInfo })).toBe(
      true,
    );
    expect(supportsVersion('mastodon', '>=5', { instanceInfo })).toBe(true);
  });

  test('treats Hometown as Mastodon', () => {
    expect(
      supports('@mastodon/endorsements', {
        instanceInfo: { version: '4.4.0', softwareName: 'hometown' },
      }),
    ).toBe(true);
  });

  test('matches software-only features', () => {
    const info = { version: '4.4.0' };
    expect(supports('@mastodon', { instanceInfo: info })).toBe(true);
    expect(supports('@gotosocial', { instanceInfo: info })).toBe(false);
  });

  test('detects Pixelfed from the version string', () => {
    const info = { version: 'pixelfed 0.12.3', softwareName: 'pixelfed' };
    expect(supports('@mastodon/lists', { instanceInfo: info })).toBe(false);
    expect(supports('@pixelfed/trending', { instanceInfo: info })).toBe(true);
  });

  test('returns false for an unknown feature', () => {
    expect(
      supports('@mastodon/does-not-exist', {
        instanceInfo: { version: '5.0.0' },
      }),
    ).toBe(false);
  });

  test('returns false when instance data is missing', () => {
    expect(supports('@mastodon/list-exclusive', { instanceInfo: {} })).toBe(
      false,
    );
  });

  test('caches until clearSupportsCache()', () => {
    const info = { version: '5.0.0' };
    expect(supports('@mastodon/endorsements', { instanceInfo: info })).toBe(
      true,
    );

    info.version = '4.3.0';
    expect(supports('@mastodon/endorsements', { instanceInfo: info })).toBe(
      true,
    );

    clearSupportsCache();
    expect(supports('@mastodon/endorsements', { instanceInfo: info })).toBe(
      false,
    );
  });
});
