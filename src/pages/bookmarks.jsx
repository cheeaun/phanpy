import { useLingui } from '@lingui/react/macro';
import { useRef } from 'preact/hooks';

import Timeline from '../components/timeline';
import { api } from '../utils/api';
import retryableValues from '../utils/retryable-values';
import { saveStatus } from '../utils/states';
import { supportsVersion } from '../utils/supports';
import useTitle from '../utils/useTitle';

const LIMIT = 20;

function Bookmarks() {
  const { t } = useLingui();
  const saveTerminology = supportsVersion('mastodon', '>=5');
  useTitle(saveTerminology ? t`Saved Posts` : t`Bookmarks`, '/b');
  const { masto, instance } = api();
  const bookmarksIterator = useRef();
  async function fetchBookmarks(firstLoad) {
    if (firstLoad || !bookmarksIterator.current) {
      bookmarksIterator.current = retryableValues(
        masto.v1.bookmarks.list({ limit: LIMIT }),
      );
    }
    const results = await bookmarksIterator.current.next();
    results.value?.forEach((item) => {
      saveStatus(item, instance);
    });
    return results;
  }

  return (
    <Timeline
      title={saveTerminology ? t`Saved Posts` : t`Bookmarks`}
      id="bookmarks"
      emptyText={
        saveTerminology
          ? t`No saved posts yet. Go save something!`
          : t`No bookmarks yet. Go bookmark something!`
      }
      errorText={
        saveTerminology
          ? t`Unable to load saved posts.`
          : t`Unable to load bookmarks.`
      }
      instance={instance}
      fetchItems={fetchBookmarks}
      useItemID
    />
  );
}

export default Bookmarks;
