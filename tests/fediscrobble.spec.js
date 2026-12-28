// @ts-check
import { expect, test } from '@playwright/test';

import {
  discoverFediScrobbleProfile,
  FediScrobbleClient,
  shouldShowPostListeningPill,
} from '../src/utils/fediscrobble.js';

test('discovers FediScrobble profiles from metadata fields and bio fallback', () => {
  const customDomain = discoverFediScrobbleProfile([
    {
      name: 'Listening',
      value:
        '<a href="https://music.example.org/@alice">music.example.org/@alice</a>',
      verifiedAt: '2026-12-01T00:00:00Z',
    },
  ]);
  expect(customDomain).toEqual({
    origin: 'https://music.example.org',
    handle: 'alice',
    profileUrl: 'https://music.example.org/users/alice',
    verified: true,
    source: 'field',
  });

  const bioMatch = discoverFediScrobbleProfile([], {
    note: '<p>FediScrobble: <a href="https://music.example.org/@bob">music.example.org/@bob</a></p>',
  });
  expect(bioMatch).toEqual({
    origin: 'https://music.example.org',
    handle: 'bob',
    profileUrl: 'https://music.example.org/users/bob',
    verified: false,
    source: 'bio',
  });

  const unrelatedBio = discoverFediScrobbleProfile([], {
    note: '<p>I love music! Follow <a href="https://mastodon.social/@band">@band</a></p>',
  });
  expect(unrelatedBio).toBeNull();
});

test('never queries direct messages', () => {
  expect(shouldShowPostListeningPill({ visibility: 'direct' })).toBe(false);
  expect(shouldShowPostListeningPill({ visibility: 'public' })).toBe(true);
  expect(shouldShowPostListeningPill({ visibility: 'unlisted' })).toBe(true);
});

test('coalesces concurrent timeline lookups and sanitizes URLs', async () => {
  let calls = 0;
  const mockFetch = async () => {
    calls++;
    return new Response(
      JSON.stringify({
        actor: { url: 'https://fediscrobble.app/users/alice' },
        results: {
          '2026-12-08T15:00:00Z': {
            matched: true,
            live: false,
            track: 'Digital Bath',
            artist: 'Deftones',
            album: 'White Pony',
            cover_url: 'javascript:alert(1)',
            listened_at: '2026-12-08T14:59:00Z',
            delta_seconds: 60,
            url: 'javascript:alert(2)',
          },
          '2026-12-08T14:00:00Z': null,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const client = new FediScrobbleClient({
    fetchImpl: mockFetch,
    batchDelayMs: 5,
  });
  const profile = { origin: 'https://fediscrobble.app', handle: 'alice' };

  const [t1, t2] = await Promise.all([
    client.getListeningAt(profile, '2026-12-08T15:00:00Z'),
    client.getListeningAt(profile, '2026-12-08T14:00:00Z'),
  ]);

  expect(calls).toBe(1);
  expect(t1?.artist).toBe('Deftones');
  expect(t1?.track).toBe('Digital Bath');
  expect(t1?.url).toBe('https://fediscrobble.app/users/alice');
  expect(t1?.cover_url).toBeNull();
  expect(t2).toBeNull();

  // Repeated cached call triggers zero network requests
  const cached = await client.getListeningAt(profile, '2026-12-08T15:00:00Z');
  expect(cached?.track).toBe('Digital Bath');
  expect(calls).toBe(1);
});

test('backs off per origin after network failures', async () => {
  let calls = 0;
  const mockFetch = async () => {
    calls++;
    throw new Error('ECONNREFUSED');
  };

  const client = new FediScrobbleClient({
    fetchImpl: mockFetch,
    batchDelayMs: 1,
    originBackoffMs: 60_000,
  });
  const profile = { origin: 'https://offline.example.test', handle: 'alice' };

  expect(await client.getNowPlaying(profile)).toBeNull();
  expect(await client.getNowPlaying(profile)).toBeNull();
  expect(calls).toBe(1);
});
