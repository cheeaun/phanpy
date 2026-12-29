import { expect, test } from '@playwright/test';

import {
  extractEmojiCounts,
  pickTopEmoji,
} from '../src/utils/year-in-posts-emoji.js';

const customEmojis = [
  {
    shortcode: 'blobcat',
    url: 'https://example.com/blobcat.png',
    staticUrl: 'https://example.com/blobcat-static.png',
  },
  {
    shortcode: 'party',
    url: 'https://example.com/party.png',
  },
  {
    shortcode: 'unused',
    url: 'https://example.com/unused.png',
  },
];

test.describe('extractEmojiCounts()', () => {
  test('counts native emoji graphemes once and duplicates as occurrences', () => {
    const { custom, native } = extractEmojiCounts('Hello 👋🏽 👨‍👩‍👧‍👦 🇲🇾 1️⃣ ❤️ 🎉🎉');

    expect(custom).toEqual([]);
    expect(native).toEqual([
      { type: 'native', emoji: '👋🏽', count: 1 },
      { type: 'native', emoji: '👨‍👩‍👧‍👦', count: 1 },
      { type: 'native', emoji: '🇲🇾', count: 1 },
      { type: 'native', emoji: '1️⃣', count: 1 },
      { type: 'native', emoji: '❤️', count: 1 },
      { type: 'native', emoji: '🎉', count: 2 },
    ]);
  });

  test('ignores plain text and non-emoji symbols without emoji presentation', () => {
    const { custom, native } = extractEmojiCounts('© 2026 ♥ #1 * ™ plain');

    expect(custom).toEqual([]);
    expect(native).toEqual([]);
  });

  test('resolves only referenced custom shortcodes present in emojis', () => {
    const { custom, native } = extractEmojiCounts(
      'hi :blobcat: and :blobcat: :unknown: :party::party:',
      customEmojis,
    );

    expect(native).toEqual([]);
    expect(custom).toEqual([
      {
        type: 'custom',
        shortcode: 'blobcat',
        url: 'https://example.com/blobcat.png',
        staticUrl: 'https://example.com/blobcat-static.png',
        count: 2,
      },
      {
        type: 'custom',
        shortcode: 'party',
        url: 'https://example.com/party.png',
        staticUrl: undefined,
        count: 2,
      },
    ]);
  });

  test('returns both custom and native emoji from a mixed post', () => {
    const { custom, native } = extractEmojiCounts(
      '🎉 :blobcat: 🎉',
      customEmojis,
    );

    expect(custom).toEqual([
      {
        type: 'custom',
        shortcode: 'blobcat',
        url: 'https://example.com/blobcat.png',
        staticUrl: 'https://example.com/blobcat-static.png',
        count: 1,
      },
    ]);
    expect(native).toEqual([{ type: 'native', emoji: '🎉', count: 2 }]);
  });

  test('returns empty results for empty text', () => {
    expect(extractEmojiCounts('', customEmojis)).toEqual({
      custom: [],
      native: [],
    });
    expect(extractEmojiCounts(null, customEmojis)).toEqual({
      custom: [],
      native: [],
    });
  });
});

test.describe('pickTopEmoji()', () => {
  test('prefers a custom emoji over a more frequent native emoji', () => {
    const entries = [
      {
        custom: [
          {
            type: 'custom',
            shortcode: 'blobcat',
            url: 'https://example.com/blobcat.png',
            staticUrl: undefined,
            count: 1,
          },
        ],
        native: [{ type: 'native', emoji: '😀', count: 5 }],
      },
      {
        custom: [],
        native: [{ type: 'native', emoji: '😀', count: 5 }],
      },
    ];

    expect(pickTopEmoji(entries)).toEqual({
      type: 'custom',
      shortcode: 'blobcat',
      url: 'https://example.com/blobcat.png',
      staticUrl: undefined,
      count: 1,
    });
  });

  test('sums counts across posts and breaks ties by earliest occurrence', () => {
    const entries = [
      {
        custom: [
          {
            type: 'custom',
            shortcode: 'b',
            url: 'https://example.com/b.png',
            count: 1,
          },
        ],
        native: [],
      },
      {
        custom: [
          {
            type: 'custom',
            shortcode: 'a',
            url: 'https://example.com/a.png',
            count: 2,
          },
        ],
        native: [],
      },
      {
        custom: [
          {
            type: 'custom',
            shortcode: 'b',
            url: 'https://example.com/b.png',
            count: 1,
          },
        ],
        native: [],
      },
    ];

    expect(pickTopEmoji(entries)).toMatchObject({
      type: 'custom',
      shortcode: 'b',
      count: 2,
    });
  });

  test('picks the highest count within a tier regardless of first occurrence', () => {
    const entries = [
      {
        custom: [],
        native: [
          { type: 'native', emoji: '😀', count: 1 },
          { type: 'native', emoji: '🎉', count: 3 },
        ],
      },
      {
        custom: [],
        native: [{ type: 'native', emoji: '😀', count: 1 }],
      },
    ];

    expect(pickTopEmoji(entries)).toEqual({
      type: 'native',
      emoji: '🎉',
      count: 3,
    });
  });

  test('falls back to the most frequent native emoji and breaks ties by earliest', () => {
    const entries = [
      {
        custom: [],
        native: [{ type: 'native', emoji: '😀', count: 2 }],
      },
      {
        custom: [],
        native: [{ type: 'native', emoji: '🎉', count: 2 }],
      },
    ];

    expect(pickTopEmoji(entries)).toEqual({
      type: 'native',
      emoji: '😀',
      count: 2,
    });
  });

  test('returns null when there are no emoji', () => {
    expect(pickTopEmoji([])).toBeNull();
    expect(pickTopEmoji([{ custom: [], native: [] }])).toBeNull();
  });
});
