const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: 'grapheme',
});
const EMOJI_GRAPHEME_RE =
  /(?:\p{Emoji_Presentation}|[\uFE0F\u20E3]|\p{Regional_Indicator}|\p{Extended_Pictographic}\p{Emoji_Modifier})/u;
const CUSTOM_SHORTCODE_RE = /:([\w+-]+):/g;

export function extractEmojiCounts(text, customEmojis = []) {
  const custom = new Map();
  const native = new Map();

  if (!text) return { custom: [], native: [] };

  if (customEmojis?.length && text.includes(':')) {
    const customMap = new Map();
    for (const emoji of customEmojis) {
      if (emoji?.shortcode && emoji?.url) {
        customMap.set(emoji.shortcode, emoji);
      }
    }

    if (customMap.size > 0) {
      CUSTOM_SHORTCODE_RE.lastIndex = 0;
      for (const match of text.matchAll(CUSTOM_SHORTCODE_RE)) {
        const shortcode = match[1];
        const emoji = customMap.get(shortcode);
        if (!emoji) continue;

        const existing = custom.get(shortcode);
        if (existing) {
          existing.count++;
        } else {
          custom.set(shortcode, {
            type: 'custom',
            shortcode,
            url: emoji.url,
            staticUrl: emoji.staticUrl,
            count: 1,
          });
        }
      }
    }
  }

  for (const { segment } of graphemeSegmenter.segment(text)) {
    if (!EMOJI_GRAPHEME_RE.test(segment)) continue;

    const existing = native.get(segment);
    if (existing) {
      existing.count++;
    } else {
      native.set(segment, { type: 'native', emoji: segment, count: 1 });
    }
  }

  return { custom: [...custom.values()], native: [...native.values()] };
}

export function pickTopEmoji(entries) {
  const counts = new Map();

  for (const entry of entries) {
    for (const item of [...(entry?.custom || []), ...(entry?.native || [])]) {
      const key = `${item.type}:${item.type === 'custom' ? item.shortcode : item.emoji}`;
      const existing = counts.get(key);
      if (existing) {
        existing.count += item.count;
      } else {
        counts.set(key, { ...item });
      }
    }
  }

  const pick = (type) => {
    let best = null;
    for (const item of counts.values()) {
      if (item.type === type && (!best || item.count > best.count)) {
        best = item;
      }
    }
    return best;
  };

  return pick('custom') || pick('native') || null;
}
