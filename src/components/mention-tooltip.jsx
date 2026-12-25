import './mention-tooltip.css';

import { useRef, useState } from 'preact/hooks';
import punycode from 'punycode/';

import {
  getCachedAccount,
  memFetchAccount,
  memResolveAccount,
} from '../utils/resolve-account';

import Avatar from './avatar';
import EmojiText from './emoji-text';
import Tooltip, { loadInterestPolyfill, supportsTooltip } from './tooltip';

let uid = 0;

export function collectMentionTooltips(container, mentions = []) {
  if (!supportsTooltip) return [];
  const anchors = container.querySelectorAll('a.mention:not(.hashtag)');
  if (!anchors.length) return [];
  loadInterestPolyfill();
  const tooltips = [];
  for (const anchor of anchors) {
    const text = (anchor.querySelector('span') || anchor).textContent.trim();
    const username = text.replace(/^[@＠]/, '');
    // Only fall back to acct/username if the URL doesn't match
    const mention =
      mentions.find((mention) => mention.url === anchor.href) ||
      mentions.find(
        (mention) => mention.acct === username || mention.username === username,
      );
    // The post only shows `@username`; offer the full handle
    const showFullAcct = !username.includes('@');
    const id = `mention-tooltip-${++uid}`;
    anchor.setAttribute('interestfor', id);
    anchor.setAttribute('aria-describedby', id);
    tooltips.push({ id, href: anchor.href, mention, showFullAcct, username });
  }
  return tooltips;
}

function MentionTooltip({
  id,
  href,
  mention,
  showFullAcct,
  username,
  instance,
}) {
  const [resolvedAccount, setResolvedAccount] = useState(null);
  const [loading, setLoading] = useState(false);
  const requestedAccountRef = useRef(false);
  const cachedAccount = mention ? getCachedAccount(mention.id, instance) : null;
  const info = resolvedAccount || cachedAccount;
  // Resolve the account for its display name
  const name = (
    info?.displayName ||
    mention?.name ||
    mention?.displayName ||
    ''
  ).trim();
  const avatar =
    info?.avatarStatic ||
    info?.avatar ||
    mention?.avatarStatic ||
    mention?.avatar;
  const emojis = info?.emojis || mention?.emojis || [];
  // Local accounts only have `username` as their acct; append the instance
  const acct = info?.acct || mention?.acct || '';
  const fullAcct = acct && !acct.includes('@') ? `${acct}@${instance}` : acct;
  const unicodeAcct = punycode.toUnicode(fullAcct);

  const requestAccount = () => {
    if (requestedAccountRef.current || mention?.name) return;
    requestedAccountRef.current = true;
    setLoading(!cachedAccount);
    (async () => {
      try {
        const account = mention
          ? await memFetchAccount(mention.id, instance)
          : await memResolveAccount(href, instance);
        if (account) setResolvedAccount(account);
        setLoading(false);
      } catch (e) {
        requestedAccountRef.current = false;
        setLoading(false);
      }
    })();
  };

  return (
    <Tooltip
      id={id}
      class="mention-tooltip"
      placement="top-start"
      onInterest={requestAccount}
    >
      <Avatar url={avatar} size={20} />
      <span class="mention-tooltip-text" dir="auto">
        {name ? (
          <EmojiText text={name} emojis={emojis} />
        ) : loading ? (
          <span class="mention-tooltip-skeleton-bar" aria-hidden="true" />
        ) : (
          <span class="mention-tooltip-acct bidi-isolate">
            {unicodeAcct || username}
          </span>
        )}
        {showFullAcct && unicodeAcct && (name || loading) && (
          <>
            {' '}
            <span class="mention-tooltip-acct bidi-isolate">{unicodeAcct}</span>
          </>
        )}
      </span>
      {loading && !unicodeAcct && (
        <span class="mention-tooltip-sr">{username}</span>
      )}
    </Tooltip>
  );
}

export default MentionTooltip;
