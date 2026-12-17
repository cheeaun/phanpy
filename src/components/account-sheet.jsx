import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useState } from 'preact/hooks';

import { api } from '../utils/api';
import {
  cacheAccount,
  fetchAccount as fetchAccountById,
  memFetchAccount,
  memResolveAccount,
} from '../utils/resolve-account';
import useLocationChange from '../utils/useLocationChange';

import AccountInfo from './account-info';
import Icon from './icon';

function AccountSheet({
  account: initialAccount,
  accountId,
  instance: propInstance,
  onClose,
}) {
  const { t } = useLingui();
  const { instance, authenticated } = api({ instance: propInstance });
  const [account, setAccount] = useState(initialAccount);
  const isString = typeof account === 'string';

  useEffect(() => {
    setAccount(initialAccount);
  }, [initialAccount, accountId, instance]);

  // Cache the account for the account page's initial paint
  useEffect(() => {
    if (isString) return;
    cacheAccount(account, instance);
  }, [account, instance, isString]);

  // Refresh the cached account used for the initial paint
  useEffect(() => {
    if (isString || !accountId) return;
    let ignore = false;
    fetchAccountById(accountId, instance)
      .then((acc) => {
        if (ignore) return;
        cacheAccount(acc, instance);
        setAccount(acc);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [accountId, instance, isString]);

  useLocationChange(onClose);

  const fetchAccount = useCallback(
    () =>
      accountId
        ? memFetchAccount(accountId, instance)
        : memResolveAccount(account, instance),
    [account, accountId, instance],
  );

  return (
    <div
      class="sheet"
      // onClick={(e) => {
      //   const accountBlock = e.target.closest('.account-block');
      //   if (accountBlock) {
      //     onClose({
      //       destination: 'account-statuses',
      //     });
      //   }
      // }}
    >
      {!!onClose && (
        <button type="button" class="sheet-close outer" onClick={onClose}>
          <Icon icon="x" alt={t`Close`} />
        </button>
      )}
      <AccountInfo
        instance={instance}
        authenticated={authenticated}
        account={account}
        fetchAccount={fetchAccount}
      />
    </div>
  );
}

export default AccountSheet;
