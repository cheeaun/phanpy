import { forwardRef } from 'preact/compat';
import { useEffect, useId, useState } from 'preact/hooks';
import { useSnapshot } from 'valtio';

import shortenNumber from '../utils/shorten-number';
import states from '../utils/states';

import Icon from './icon';
import Tooltip from './tooltip';

const StatusButton = forwardRef((props, ref) => {
  let {
    checked,
    count,
    extraCount,
    class: className,
    title,
    alt,
    size,
    icon,
    iconSize = 'l',
    onClick,
    ...otherProps
  } = props;
  if (typeof title === 'string') {
    title = [title, title];
  }
  if (typeof alt === 'string') {
    alt = [alt, alt];
  }

  const snapStates = useSnapshot(states);
  const hidePostMetrics = snapStates.settings.hidePostMetrics;
  const tooltipId = useId();

  const [buttonTitle, setButtonTitle] = useState(title[0] || '');
  const [iconAlt, setIconAlt] = useState(alt[0] || '');

  useEffect(() => {
    if (checked) {
      setButtonTitle(title[1] || '');
      setIconAlt(alt[1] || '');
    } else {
      setButtonTitle(title[0] || '');
      setIconAlt(alt[0] || '');
    }
  }, [checked, title, alt]);

  return (
    <>
      <button
        ref={ref}
        type="button"
        // TODO: Include the count in a localized accessible label.
        aria-label={iconAlt}
        interestfor={tooltipId}
        aria-describedby={tooltipId}
        class={`plain ${size ? 'small' : ''} ${className} ${
          checked ? 'checked' : ''
        }`}
        onClick={(e) => {
          if (!onClick) return;
          e.preventDefault();
          e.stopPropagation();
          onClick(e);
        }}
        {...otherProps}
      >
        <Icon icon={icon} size={iconSize} />
        {!hidePostMetrics && (!!count || !!extraCount) && (
          <>
            {' '}
            {!!count && <small title={count}>{shortenNumber(count)}</small>}
            {!!count && !!extraCount && <small>+</small>}
            {!!extraCount && (
              <small title={extraCount}>{shortenNumber(extraCount)}</small>
            )}
          </>
        )}
      </button>
      <Tooltip id={tooltipId}>{buttonTitle}</Tooltip>
    </>
  );
});

export default StatusButton;
