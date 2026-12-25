function normalizeURL(url, { search = false } = {}) {
  const parsed = URL.parse(url);
  if (!parsed) return url;
  const origin = parsed.origin;
  const pathname = parsed.pathname.replace(/\/$/, '') || '/';
  if (!search) return origin + pathname;
  parsed.searchParams.sort();
  return origin + pathname + parsed.search;
}

export default function isSameURL(a, b, { search = false } = {}) {
  if (!a || !b) return false;
  if (a === b) return true;
  return normalizeURL(a, { search }) === normalizeURL(b, { search });
}
