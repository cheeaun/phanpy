import './listening-pill.css';

import { Trans } from '@lingui/react/macro';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSnapshot } from 'valtio';

import {
  discoverFediScrobbleProfile,
  fediScrobbleClient,
  shouldShowPostListeningPill,
} from '../utils/fediscrobble';
import states from '../utils/states';

export default function ListeningPill({ status, account, live = false }) {
  const snapStates = useSnapshot(states);
  const enabled = !!snapStates.settings.fediscrobble;
  const [track, setTrack] = useState(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const targetAccount = live ? account : status?.account;

  const profile = useMemo(() => {
    if (!enabled || !targetAccount) return null;
    if (!live && !shouldShowPostListeningPill(status)) return null;
    return discoverFediScrobbleProfile(targetAccount.fields, {
      note: targetAccount.note,
    });
  }, [enabled, live, status, targetAccount]);

  const createdAt = status?.createdAt;

  useEffect(() => {
    let cancelled = false;
    if (!profile) {
      setTrack(null);
      return;
    }

    const promise = live
      ? fediScrobbleClient.getNowPlaying(profile)
      : fediScrobbleClient.getListeningAt(profile, createdAt);

    promise.then((result) => {
      if (!cancelled) {
        setTrack(result);
        setCoverFailed(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [profile, live, createdAt]);

  if (!track || !track.artist || !track.track) return null;

  const baseTitle = `${track.artist} — ${track.track}`;
  const title = track.album ? `${baseTitle} (${track.album})` : baseTitle;

  return (
    <div class="listening-pill-wrap">
      <a
        href={track.url}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        class={`listening-pill ${live ? 'listening-pill-live' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {track.cover_url && !coverFailed ? (
          <img
            src={track.cover_url}
            alt=""
            loading="lazy"
            class="listening-pill-cover"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <span class="listening-pill-note" aria-hidden="true">
            ♫
          </span>
        )}
        <span class="listening-pill-text">
          {live ? (
            <span class="listening-pill-live-prefix">
              <Trans>Listening now</Trans> ·{' '}
            </span>
          ) : (
            <span class="listening-pill-prefix">
              <Trans>Listening to:</Trans>{' '}
            </span>
          )}
          <span class="listening-pill-artist">{track.artist}</span>
          <span class="listening-pill-sep"> — </span>
          <span>{track.track}</span>
        </span>
      </a>
    </div>
  );
}
