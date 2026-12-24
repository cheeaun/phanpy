import { Trans, useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'preact/hooks';

import { api } from '../utils/api';
import { addListStore, deleteListStore, updateListStore } from '../utils/lists';
import supports, { supportsVersion } from '../utils/supports';

import Icon from './icon';
import ListExclusiveBadge from './list-exclusive-badge';
import MenuConfirm from './menu-confirm';

function ListAddEdit({ list, onClose }) {
  const { t } = useLingui();
  const { masto } = api();
  const [uiState, setUIState] = useState('default');
  const customFeedsTerminology = supportsVersion('mastodon', '>=5');
  const editMode = !!list;
  const [showReplies, setShowReplies] = useState(
    !editMode || list.repliesPolicy !== 'none',
  );
  const [repliesPolicy, setRepliesPolicy] = useState(
    editMode && list.repliesPolicy !== 'none' ? list.repliesPolicy : 'list',
  );
  const nameFieldRef = useRef();
  const exclusiveFieldRef = useRef();
  useEffect(() => {
    if (editMode) {
      nameFieldRef.current.value = list.title;
      if (exclusiveFieldRef.current) {
        exclusiveFieldRef.current.checked = list.exclusive;
      }
    }
  }, [editMode]);
  const supportsExclusive =
    supports('@mastodon/list-exclusive') ||
    supports('@gotosocial/list-exclusive');

  return (
    <div class="sheet">
      {!!onClose && (
        <button type="button" class="sheet-close" onClick={onClose}>
          <Icon icon="x" alt={t`Close`} />
        </button>
      )}{' '}
      <header>
        <h2>
          {editMode
            ? customFeedsTerminology
              ? t`Edit feed`
              : t`Edit list`
            : customFeedsTerminology
              ? t`New custom feed`
              : t`New list`}
        </h2>
      </header>
      <main>
        <form
          class="list-form"
          onSubmit={(e) => {
            e.preventDefault(); // Get form values

            const formData = new FormData(e.target);
            const title = formData.get('title');
            const repliesPolicyValue = formData.get('replies_policy');
            const exclusive = supportsExclusive
              ? formData.get('exclusive') === 'on'
              : undefined;
            console.log({
              title,
              repliesPolicy: repliesPolicyValue,
              exclusive,
            });
            setUIState('loading');

            (async () => {
              try {
                let listResult;

                if (editMode) {
                  listResult = await masto.v1.lists.$select(list.id).update({
                    title,
                    replies_policy: repliesPolicyValue,
                    exclusive,
                  });
                } else {
                  listResult = await masto.v1.lists.create({
                    title,
                    replies_policy: repliesPolicyValue,
                    exclusive,
                  });
                }

                console.log(listResult);
                setUIState('default');
                onClose?.({
                  state: 'success',
                  list: listResult,
                });

                setTimeout(() => {
                  if (editMode) {
                    updateListStore(listResult);
                  } else {
                    addListStore(listResult);
                  }
                }, 1);
              } catch (e) {
                console.error(e);
                setUIState('error');
                alert(
                  editMode
                    ? customFeedsTerminology
                      ? t`Unable to edit feed.`
                      : t`Unable to edit list.`
                    : customFeedsTerminology
                      ? t`Unable to create feed.`
                      : t`Unable to create list.`,
                );
              }
            })();
          }}
        >
          <div class="list-form-row">
            <label for="list-title">
              <Trans context="label">Name</Trans>{' '}
              <input
                ref={nameFieldRef}
                type="text"
                id="list-title"
                name="title"
                required
                disabled={uiState === 'loading'}
                dir="auto"
              />
            </label>
          </div>
          <div class="list-form-row">
            <input
              type="hidden"
              name="replies_policy"
              value={showReplies ? repliesPolicy : 'none'}
            />
            <label class="label-block">
              <input
                type="checkbox"
                checked={showReplies}
                disabled={uiState === 'loading'}
                onChange={(e) => setShowReplies(e.target.checked)}
              />{' '}
              <Trans>Show replies</Trans>
            </label>
            <div class="list-form-radios">
              <label>
                <input
                  type="radio"
                  name="replies-policy-choice"
                  value="list"
                  checked={repliesPolicy === 'list'}
                  disabled={uiState === 'loading' || !showReplies}
                  onChange={() => setRepliesPolicy('list')}
                />{' '}
                {customFeedsTerminology ? (
                  <Trans>To feed members only</Trans>
                ) : (
                  <Trans>To list members only</Trans>
                )}
              </label>
              <label>
                <input
                  type="radio"
                  name="replies-policy-choice"
                  value="followed"
                  checked={repliesPolicy === 'followed'}
                  disabled={uiState === 'loading' || !showReplies}
                  onChange={() => setRepliesPolicy('followed')}
                />{' '}
                <Trans>To anyone I follow</Trans>
              </label>
            </div>
          </div>
          {supportsExclusive && (
            <div class="list-form-row">
              <label class="label-block">
                <input
                  ref={exclusiveFieldRef}
                  type="checkbox"
                  name="exclusive"
                  disabled={uiState === 'loading'}
                />{' '}
                {customFeedsTerminology ? (
                  <Trans>Hide posts in this feed from Home/Following</Trans>
                ) : (
                  <Trans>Hide posts on this list from Home/Following</Trans>
                )}{' '}
                <ListExclusiveBadge insignificant />
              </label>
            </div>
          )}
          <div class="list-form-footer">
            <button type="submit" disabled={uiState === 'loading'}>
              {editMode ? t`Save` : t`Create`}
            </button>
            {editMode && (
              <MenuConfirm
                disabled={uiState === 'loading'}
                align="end"
                menuItemClassName="danger"
                confirmLabel={
                  customFeedsTerminology
                    ? t`Delete this feed?`
                    : t`Delete this list?`
                }
                onClick={() => {
                  // const yes = confirm('Delete this list?');
                  // if (!yes) return;
                  setUIState('loading');

                  (async () => {
                    try {
                      await masto.v1.lists.$select(list.id).remove();
                      setUIState('default');
                      onClose?.({
                        state: 'deleted',
                      });
                      setTimeout(() => {
                        deleteListStore(list.id);
                      }, 1);
                    } catch (e) {
                      console.error(e);
                      setUIState('error');
                      alert(
                        customFeedsTerminology
                          ? t`Unable to delete feed.`
                          : t`Unable to delete list.`,
                      );
                    }
                  })();
                }}
              >
                <button
                  type="button"
                  class="light danger"
                  disabled={uiState === 'loading'}
                >
                  <Trans>Delete…</Trans>
                </button>
              </MenuConfirm>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}

export default ListAddEdit;
