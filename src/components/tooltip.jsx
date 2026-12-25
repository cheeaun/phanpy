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
  anchorRef,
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
    const anchorElement = anchorRef?.current;
    if (!anchorElement || !supportsTooltip) return;
    const tooltip = ref.current;
    if (!tooltip) return;

    const describedBy = anchorElement.getAttribute('aria-describedby');
    anchorElement.setAttribute(
      'aria-describedby',
      describedBy ? `${describedBy} ${id}` : id,
    );
    const prevTrigger = anchorElement.getAttribute('data-tooltip-trigger');
    anchorElement.setAttribute('data-tooltip-trigger', '');

    const anchorName = `--tooltip-${id}`;
    const prevAnchorName = anchorElement.style.getPropertyValue('anchor-name');
    const prevPositionAnchor =
      tooltip.style.getPropertyValue('position-anchor');
    anchorElement.style.setProperty('anchor-name', anchorName);
    tooltip.style.setProperty('position-anchor', anchorName);

    return () => {
      if (describedBy) {
        anchorElement.setAttribute('aria-describedby', describedBy);
      } else {
        anchorElement.removeAttribute('aria-describedby');
      }
      if (prevTrigger === null) {
        anchorElement.removeAttribute('data-tooltip-trigger');
      } else {
        anchorElement.setAttribute('data-tooltip-trigger', prevTrigger);
      }
      if (prevAnchorName) {
        anchorElement.style.setProperty('anchor-name', prevAnchorName);
      } else {
        anchorElement.style.removeProperty('anchor-name');
      }
      if (prevPositionAnchor) {
        tooltip.style.setProperty('position-anchor', prevPositionAnchor);
      } else {
        tooltip.style.removeProperty('position-anchor');
      }
    };
  }, [anchorRef, id]);

  useEffect(() => {
    if (!import.meta.env.DEV || anchorRef || !supportsTooltip) return;
    if (!document.querySelector(`[interestfor="${CSS.escape(id)}"]`)) {
      console.warn(`Tooltip "${id}" has no interestfor invoker`);
    }
  }, [anchorRef, id]);

  useEffect(() => {
    const tooltip = ref.current;
    if (!tooltip) return;
    const anchorElement = anchorRef?.current;

    const show = () => {
      onInterestRef.current?.();
      setMounted(true);
      if (anchorElement && !tooltip.matches(':popover-open')) {
        tooltip.showPopover();
      }
    };
    const hide = () => {
      if (tooltip.matches(':popover-open')) tooltip.hidePopover();
    };

    if (anchorElement) {
      const onAnchorPointerEnter = (e) => {
        if (e.pointerType === 'touch') return;
        show();
      };
      const onAnchorPointerLeave = (e) => {
        if (e.pointerType === 'touch') return;
        hide();
      };
      const onAnchorFocusIn = () => show();
      const onAnchorFocusOut = (e) => {
        if (anchorElement.contains(e.relatedTarget)) return;
        hide();
      };

      anchorElement.addEventListener('pointerenter', onAnchorPointerEnter);
      anchorElement.addEventListener('pointerleave', onAnchorPointerLeave);
      anchorElement.addEventListener('focusin', onAnchorFocusIn);
      anchorElement.addEventListener('focusout', onAnchorFocusOut);
      return () => {
        anchorElement.removeEventListener('pointerenter', onAnchorPointerEnter);
        anchorElement.removeEventListener('pointerleave', onAnchorPointerLeave);
        anchorElement.removeEventListener('focusin', onAnchorFocusIn);
        anchorElement.removeEventListener('focusout', onAnchorFocusOut);
      };
    }

    loadInterestPolyfill();
    const onInterestEvent = () => show();
    tooltip.addEventListener('interest', onInterestEvent);
    return () => {
      tooltip.removeEventListener('interest', onInterestEvent);
    };
  }, [anchorRef]);

  if (!supportsTooltip) return null;

  return (
    <span
      ref={ref}
      id={id}
      class={`tooltip ${className}`}
      data-placement={placement}
      data-plain={anchorRef ? '' : undefined}
      popover="hint"
    >
      {mounted ? children : null}
    </span>
  );
}

export default Tooltip;
