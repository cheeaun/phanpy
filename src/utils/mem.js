import { memoize } from 'micro-memoize';

// Only assign to window if in browser environment
if (typeof window !== 'undefined') {
  window._memoize = memoize;
}

export default function mem(fn, opts = {}) {
  return memoize(fn, {
    maxSize: 30,
    ...opts,
    isKeyItemEqual: 'deep',
  });
}
