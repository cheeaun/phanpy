import './tooltip.css';

import { useEffect, useRef, useState } from 'preact/hooks';

const supportsPopover =
  typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
const supportsAnchorPositioning =
  typeof CSS !== 'undefined' &&
  CSS.supports?.('anchor-name: --x') &&
  CSS.supports?.('position-anchor: --x');

export const supportsTooltip = supportsPopover && supportsAnchorPositioning;

let polyfillRequested = false;

export function loadInterestPolyfill() {
  if (polyfillRequested) return;
  polyfillRequested = true;
  if (
    typeof HTMLAnchorElement !== 'undefined' &&
    !('interestForElement' in HTMLAnchorElement.prototype)
  ) {
    // Chromium ships interest invokers; polyfill the rest
    import('interestfor').catch(() => {});
  }
}

function Tooltip({
  id,
  anchor,
  children,
  class: className = '',
  placement = 'bottom',
  onInterest,
}) {
  const ref = useRef();
  const [mounted, setMounted] = useState(false);

  const onInterestRef = useRef(onInterest);
  onInterestRef.current = onInterest;

  useEffect(() => {
    if (!anchor) return;
    const describedBy = anchor.getAttribute('aria-describedby');
    anchor.setAttribute('interestfor', id);
    anchor.setAttribute(
      'aria-describedby',
      describedBy ? `${describedBy} ${id}` : id,
    );
    return () => {
      anchor.removeAttribute('interestfor');
      if (describedBy) {
        anchor.setAttribute('aria-describedby', describedBy);
      } else {
        anchor.removeAttribute('aria-describedby');
      }
    };
  }, [anchor, id]);

  useEffect(() => {
    if (!import.meta.env.DEV || anchor) return;
    if (!document.querySelector(`[interestfor="${CSS.escape(id)}"]`)) {
      console.warn(`Tooltip "${id}" has no interestfor invoker`);
    }
  }, [anchor, id]);

  useEffect(() => {
    const tooltip = ref.current;
    if (!tooltip) return;

    loadInterestPolyfill();
    const onInterestEvent = () => {
      onInterestRef.current?.();
      setMounted(true);
    };
    tooltip.addEventListener('interest', onInterestEvent);
    return () => tooltip.removeEventListener('interest', onInterestEvent);
  }, []);

  if (!supportsTooltip) return null;

  return (
    <span
      ref={ref}
      id={id}
      class={`tooltip ${className}`}
      data-placement={placement}
      popover="hint"
    >
      {mounted ? children : null}
    </span>
  );
}

export default Tooltip;
