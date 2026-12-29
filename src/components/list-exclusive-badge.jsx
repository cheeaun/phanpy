import './list-exclusive-badge.css';

import { useLingui } from '@lingui/react/macro';

import { supportsVersion } from '../utils/supports';

import Icon from './icon';

function ListExclusiveBadge({ insignificant }) {
  const { t } = useLingui();
  const customFeedsTerminology = supportsVersion('mastodon', '>=5');
  return (
    <Icon
      icon="filter"
      size="xs"
      class={`list-exclusive-badge ${insignificant ? 'insignificant' : ''}`}
      title={
        customFeedsTerminology
          ? t`Posts in this feed are hidden from Home/Following`
          : t`Posts on this list are hidden from Home/Following`
      }
    />
  );
}

export default ListExclusiveBadge;
