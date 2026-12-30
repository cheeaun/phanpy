import { forwardRef } from 'preact/compat';
import { useLocation } from 'react-router-dom';

import states from '../utils/states';

/* NOTES
   =====
   Initially this uses <NavLink> from react-router-dom, but it doesn't work:
   1. It interferes with nested <a> inside <a> and it's difficult to preventDefault/stopPropagation from the nested <a>
   2. isActive doesn't work properly with the weird routes that's set up in this app, due to the faux "location" to make the modals work and prevent unmounting
   3. Not using <Link state/> because it modifies history.state that *persists* across page reloads. I don't need that, so using valtio's states instead.
*/

const Link = forwardRef((props, ref) => {
  let routerLocation;
  try {
    routerLocation = useLocation();
  } catch (e) {}
  let hash = (location.hash || '').replace(/^#/, '').trim();
  if (hash === '') hash = '/';
  const {
    to,
    as: Component = 'a',
    onClick,
    onKeyDown,
    onAuxClick,
    ...restProps
  } = props;

  // Handle encodeURIComponent of searchParams values
  if (!!hash && hash !== '/' && hash.includes('?')) {
    const parsedHash = URL.parse(hash, location.origin); // Fake base URL
    if (parsedHash?.searchParams?.size) {
      const searchParamsStr = Array.from(parsedHash.searchParams.entries())
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
      hash = parsedHash.pathname + '?' + searchParamsStr;
    }
  }

  const isActive = hash === to || decodeURIComponent(hash) === to;
  const isAnchor = Component === 'a';
  const href = `#${to}`;
  const interactiveSelector =
    'a, button, input, select, textarea, label, summary, video, audio, [role="button"], [role="link"]';

  const handleClick = (e) => {
    if (isAnchor) {
      if (e.currentTarget?.parentNode?.closest('a')) {
        // If this <a> is nested inside another <a>
        e.stopPropagation();
      }
      if (routerLocation) states.prevLocation = routerLocation;
      onClick?.(e);
      return;
    }
    const interactive = e.target?.closest?.(interactiveSelector);
    if (interactive && interactive !== e.currentTarget) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      e.preventDefault();
      window.open(new URL(href, location.href).href, '_blank', 'noopener');
      return;
    }
    if (routerLocation) states.prevLocation = routerLocation;
    onClick?.(e);
    if (e.defaultPrevented) return;
    e.preventDefault();
    location.hash = to;
  };

  const handleKeyDown = (e) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.target === e.currentTarget && e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.click();
    }
  };

  const handleAuxClick = (e) => {
    onAuxClick?.(e);
    if (e.defaultPrevented || e.button !== 1) return;
    const interactive = e.target?.closest?.(interactiveSelector);
    if (interactive && interactive !== e.currentTarget) return;
    e.preventDefault();
    window.open(new URL(href, location.href).href, '_blank', 'noopener');
  };

  return (
    <Component
      ref={ref}
      {...(isAnchor ? { href } : { role: 'link', tabIndex: 0 })}
      {...restProps}
      class={`${props.class || ''} ${isActive ? 'is-active' : ''}`}
      onClick={handleClick}
      onKeyDown={isAnchor ? onKeyDown : handleKeyDown}
      onAuxClick={isAnchor ? onAuxClick : handleAuxClick}
    />
  );
});

export default Link;
