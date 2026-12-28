const FIELD_LABEL_HINT_RE =
  /\b(?:fediscrobble|scrobbl\w*|listening|now\s*playing|music)\b/i;
const BIO_LABEL_HINT_RE =
  /(?:^|[\s(>])(?:fediscrobble|scrobbl\w*)(?:\s+(?:at|on|profile))?\s*(?:[:—–\-@]\s*)?$/i;
const BIO_BOUNDARY_SPLIT_RE =
  /<\/a>|<\/p>|<p\b[^>]*>|<br\s*\/?>|<\/?li\b[^>]*>|\r?\n|[|•·]/i;
const HOST_HINT_RE = /(?:^|\.)fediscrobble\./i;
const HREF_RE = /href=["'](https?:\/\/[^"']+)["']/i;
const ANCHOR_TAG_RE = /<a\b[^>]+?\bhref=["'](https?:\/\/[^"']+)["'][^>]*>/gi;
const PLAIN_URL_RE = /(https?:\/\/[^\s<"']+)/gi;
const FIRST_URL_RE = /(https?:\/\/[^\s<"']+)/i;
const PROTOCOL_PREFIX_RE = /^https?:\/\//;
const PATH_SUFFIX_RE = /\/.*$/;
const HTML_TAG_RE = /<[^>]+>/g;
const MULTI_SPACE_RE = /\s+/g;
const TRAILING_SLASHES_RE = /\/+$/;
const USER_PATH_RE = /^\/(?:users\/|@)([^/?#]+)\/?$/;
const MAX_CACHE_ENTRIES = 2000;

export function sanitizeFediScrobbleHttpUrl(rawUrl, fallback) {
  if (typeof rawUrl === 'string' && rawUrl.trim()) {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {
      // Fall through to safe fallback
    }
  }
  return fallback;
}

function normalizeHostEntry(entry) {
  const trimmed = String(entry || '')
    .trim()
    .toLowerCase();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).host.toLowerCase();
    }
    return new URL(`https://${trimmed}`).host.toLowerCase();
  } catch {
    return trimmed.replace(PROTOCOL_PREFIX_RE, '').replace(PATH_SUFFIX_RE, '');
  }
}

function extractUrlFromFieldValue(rawValue) {
  const hrefMatch = rawValue.match(HREF_RE);
  if (hrefMatch?.[1]) return hrefMatch[1];
  const plainMatch = rawValue.match(FIRST_URL_RE);
  return plainMatch?.[1] ?? null;
}

function stripTags(html) {
  return html.replace(HTML_TAG_RE, ' ').replace(MULTI_SPACE_RE, ' ').trim();
}

function extractImmediatePrecedingClause(htmlBeforeLink) {
  const segments = htmlBeforeLink.split(BIO_BOUNDARY_SPLIT_RE);
  const tail = segments[segments.length - 1] ?? '';
  return stripTags(tail).slice(-60);
}

function extractBioLinkCandidates(html) {
  const candidates = [];
  for (const match of html.matchAll(ANCHOR_TAG_RE)) {
    const url = match[1];
    if (!url) continue;
    const idx = match.index ?? 0;
    const precedingRaw = html.slice(Math.max(0, idx - 160), idx);
    candidates.push({
      url,
      precedingText: extractImmediatePrecedingClause(precedingRaw),
    });
  }
  if (candidates.length === 0) {
    for (const match of html.matchAll(PLAIN_URL_RE)) {
      const url = match[1];
      if (!url) continue;
      const idx = match.index ?? 0;
      const precedingRaw = html.slice(Math.max(0, idx - 160), idx);
      candidates.push({
        url,
        precedingText: extractImmediatePrecedingClause(precedingRaw),
      });
    }
  }
  return candidates;
}

function safeDecodeURIComponent(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export function shouldShowPostListeningPill(status) {
  return Boolean(status && status.visibility !== 'direct');
}

export function discoverFediScrobbleProfile(fields, options = {}) {
  const knownHostSet = new Set(
    (options.knownHosts ?? [])
      .map(normalizeHostEntry)
      .filter((h) => h.length > 0),
  );

  if (fields && fields.length > 0) {
    for (const field of fields) {
      const verified = Boolean(field.verifiedAt || field.verified_at);
      if (options.requireVerified && !verified) continue;

      const rawUrl = extractUrlFromFieldValue(field.value || '');
      if (!rawUrl) continue;

      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        continue;
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;

      const pathMatch = parsed.pathname.match(USER_PATH_RE);
      if (!pathMatch?.[1]) continue;

      const hostLower = parsed.host.toLowerCase();
      const matchesHint =
        FIELD_LABEL_HINT_RE.test(field.name || '') ||
        HOST_HINT_RE.test(hostLower) ||
        knownHostSet.has(hostLower);

      if (!matchesHint) continue;

      const handle = safeDecodeURIComponent(pathMatch[1]);
      if (!handle) continue;

      return {
        origin: parsed.origin,
        handle,
        profileUrl: `${parsed.origin}/users/${encodeURIComponent(handle)}`,
        verified,
        source: 'field',
      };
    }
  }

  if (!options.requireVerified && options.note) {
    for (const candidate of extractBioLinkCandidates(options.note)) {
      let parsed;
      try {
        parsed = new URL(candidate.url);
      } catch {
        continue;
      }
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;

      const pathMatch = parsed.pathname.match(USER_PATH_RE);
      if (!pathMatch?.[1]) continue;

      const hostLower = parsed.host.toLowerCase();
      const matchesHost =
        HOST_HINT_RE.test(hostLower) || knownHostSet.has(hostLower);
      const matchesPrecedingLabel = BIO_LABEL_HINT_RE.test(
        candidate.precedingText,
      );
      if (!matchesHost && !matchesPrecedingLabel) continue;

      const handle = safeDecodeURIComponent(pathMatch[1]);
      if (!handle) continue;

      return {
        origin: parsed.origin,
        handle,
        profileUrl: `${parsed.origin}/users/${encodeURIComponent(handle)}`,
        verified: false,
        source: 'bio',
      };
    }
  }

  return null;
}

export class FediScrobbleClient {
  constructor(options = {}) {
    this.fetchImpl =
      options.fetchImpl ?? ((...args) => globalThis.fetch(...args));
    this.windowSeconds = options.windowSeconds ?? 300;
    this.batchDelayMs = options.batchDelayMs ?? 25;
    this.historicalCacheTtlMs = options.historicalCacheTtlMs ?? 60 * 60 * 1000;
    this.liveCacheTtlMs = options.liveCacheTtlMs ?? 30 * 1000;
    this.timeoutMs = options.timeoutMs ?? 2500;
    this.originBackoffMs = options.originBackoffMs ?? 60 * 1000;

    this.atCache = new Map();
    this.nowPlayingCache = new Map();
    this.originBackoffUntil = new Map();
    this.pendingBatches = new Map();
  }

  clearCache() {
    this.atCache.clear();
    this.nowPlayingCache.clear();
    this.originBackoffUntil.clear();
  }

  isBackedOff(origin) {
    const until = this.originBackoffUntil.get(origin);
    if (!until) return false;
    if (until <= Date.now()) {
      this.originBackoffUntil.delete(origin);
      return false;
    }
    return true;
  }

  recordOriginFailure(origin) {
    if (this.originBackoffMs > 0) {
      if (this.originBackoffUntil.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.originBackoffUntil.keys().next().value;
        if (oldestKey !== undefined) this.originBackoffUntil.delete(oldestKey);
      }
      this.originBackoffUntil.set(origin, Date.now() + this.originBackoffMs);
    }
  }

  async fetchWithTimeout(input, init) {
    if (this.timeoutMs <= 0 || typeof AbortController === 'undefined') {
      return this.fetchImpl(input, init);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchImpl(input, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async getNowPlaying(profile) {
    const origin = profile.origin.replace(TRAILING_SLASHES_RE, '');
    const key = `${origin}::${profile.handle}`;
    const cached = this.nowPlayingCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (this.isBackedOff(origin)) return null;

    try {
      const url = `${origin}/api/v1/actors/${encodeURIComponent(profile.handle)}/now-playing`;
      const res = await this.fetchWithTimeout(url);
      if (!res.ok) {
        if (res.status >= 500) this.recordOriginFailure(origin);
        return null;
      }
      const data = await res.json();
      const fallbackProfileUrl = `${origin}/users/${encodeURIComponent(profile.handle)}`;
      const safeCoverUrl = sanitizeFediScrobbleHttpUrl(data.cover_url, '');
      const value =
        data.playing && data.track && data.artist
          ? {
              matched: true,
              live: true,
              track: data.track,
              artist: data.artist,
              album: data.album ?? null,
              cover_url: safeCoverUrl || null,
              listened_at: null,
              delta_seconds: 0,
              url: sanitizeFediScrobbleHttpUrl(data.url, fallbackProfileUrl),
            }
          : null;

      if (this.nowPlayingCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.nowPlayingCache.keys().next().value;
        if (oldestKey !== undefined) this.nowPlayingCache.delete(oldestKey);
      }
      this.nowPlayingCache.set(key, {
        value,
        expiresAt: Date.now() + this.liveCacheTtlMs,
      });
      return value;
    } catch {
      this.recordOriginFailure(origin);
      return null;
    }
  }

  getListeningAt(profile, timestamp) {
    const origin = profile.origin.replace(TRAILING_SLASHES_RE, '');
    const ts =
      timestamp instanceof Date
        ? timestamp.toISOString()
        : String(timestamp || '').trim();
    if (!ts) return Promise.resolve(null);

    const cacheKey = `${origin}::${profile.handle}::${ts}`;
    const cached = this.atCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.value);
    }
    if (this.isBackedOff(origin)) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      const batchKey = `${origin}::${profile.handle}`;
      let batch = this.pendingBatches.get(batchKey);
      if (!batch) {
        const timer = setTimeout(() => {
          void this.flushBatch(batchKey);
        }, this.batchDelayMs);
        batch = {
          profile: { origin, handle: profile.handle },
          items: [],
          timer,
        };
        this.pendingBatches.set(batchKey, batch);
      }
      batch.items.push({ ts, resolve });
    });
  }

  async getListeningBatch(profile, timestamps) {
    const out = new Map();
    const origin = profile.origin.replace(TRAILING_SLASHES_RE, '');
    const normalized = timestamps.map((t) =>
      t instanceof Date ? t.toISOString() : String(t || '').trim(),
    );
    const missing = [];

    for (const ts of normalized) {
      if (!ts) continue;
      const cacheKey = `${origin}::${profile.handle}::${ts}`;
      const cached = this.atCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        out.set(ts, cached.value);
      } else if (!missing.includes(ts)) {
        missing.push(ts);
      }
    }

    if (missing.length === 0) return out;
    if (this.isBackedOff(origin)) {
      for (const ts of missing) out.set(ts, null);
      return out;
    }

    const profileUrl = `${origin}/users/${encodeURIComponent(profile.handle)}`;

    for (let i = 0; i < missing.length; i += 50) {
      const chunk = missing.slice(i, i + 50);
      try {
        const endpoint = `${origin}/api/v1/actors/${encodeURIComponent(profile.handle)}/at`;
        let res;
        if (chunk.length === 1) {
          const qs = new URLSearchParams({
            ts: chunk[0],
            window: String(this.windowSeconds),
          });
          res = await this.fetchWithTimeout(`${endpoint}?${qs.toString()}`);
        } else {
          res = await this.fetchWithTimeout(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              timestamps: chunk,
              window: this.windowSeconds,
            }),
          });
        }

        if (!res.ok) {
          if (res.status >= 500) this.recordOriginFailure(origin);
          for (const ts of chunk) out.set(ts, null);
          continue;
        }

        if (chunk.length === 1) {
          const single = await res.json();
          const safeCover = sanitizeFediScrobbleHttpUrl(single.cover_url, '');
          const val =
            single.matched && single.track && single.artist
              ? {
                  ...single,
                  cover_url: safeCover || null,
                  url: sanitizeFediScrobbleHttpUrl(single.url, profileUrl),
                }
              : null;
          this.cacheAt(origin, profile.handle, chunk[0], val);
          out.set(chunk[0], val);
        } else {
          const batchBody = await res.json();
          const baseUrl = sanitizeFediScrobbleHttpUrl(
            batchBody.actor?.url,
            profileUrl,
          );
          for (const ts of chunk) {
            const item = batchBody.results?.[ts] ?? null;
            const safeCover = sanitizeFediScrobbleHttpUrl(item?.cover_url, '');
            const val =
              item && item.matched && item.track && item.artist
                ? {
                    ...item,
                    cover_url: safeCover || null,
                    url: sanitizeFediScrobbleHttpUrl(item.url, baseUrl),
                  }
                : null;
            this.cacheAt(origin, profile.handle, ts, val);
            out.set(ts, val);
          }
        }
      } catch {
        this.recordOriginFailure(origin);
        for (const ts of chunk) out.set(ts, null);
      }
    }

    return out;
  }

  cacheAt(origin, handle, ts, value) {
    const parsedMs = Date.parse(ts);
    const isHistorical =
      !Number.isNaN(parsedMs) && Date.now() - parsedMs > 10 * 60 * 1000;
    const ttl = isHistorical ? this.historicalCacheTtlMs : this.liveCacheTtlMs;
    if (this.atCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.atCache.keys().next().value;
      if (oldestKey !== undefined) this.atCache.delete(oldestKey);
    }
    this.atCache.set(`${origin}::${handle}::${ts}`, {
      value,
      expiresAt: Date.now() + ttl,
    });
  }

  async flushBatch(batchKey) {
    const batch = this.pendingBatches.get(batchKey);
    if (!batch) return;
    this.pendingBatches.delete(batchKey);
    clearTimeout(batch.timer);

    const uniqueTs = [...new Set(batch.items.map((item) => item.ts))];
    const results = await this.getListeningBatch(batch.profile, uniqueTs);

    for (const item of batch.items) {
      item.resolve(results.get(item.ts) ?? null);
    }
  }
}

export const fediScrobbleClient = new FediScrobbleClient();
