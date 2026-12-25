import { useLingui } from '@lingui/react/macro';

import useTruncated from '../utils/useTruncated';

import Link from './link';

function TruncatedLink(props) {
  const { t } = useLingui();
  const ref = useTruncated();
  return <Link {...props} as="div" data-read-more={t`Read more →`} ref={ref} />;
}

export default TruncatedLink;
