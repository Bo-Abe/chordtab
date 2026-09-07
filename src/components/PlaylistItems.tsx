'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { movePlaylistItem, removeFromPlaylist } from '@/app/actions/playlists';
import { useT } from './I18nProvider';

interface Item {
  id: string;
  slug: string;
  title: string;
  artist: string;
}

export default function PlaylistItems({
  playlistId,
  items,
  isOwner
}: {
  playlistId: string;
  items: Item[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <ol className="list">
        {items.map((it, i) => (
          <li key={it.id}>
            <span>
              <Link href={`/chansons/${it.slug}`}><strong>{it.title}</strong></Link>
              {it.artist && <span className="muted"> — {it.artist}</span>}
            </span>
            {isOwner && (
              <span className="row">
                <button
                  className="btn sm"
                  disabled={pending || i === 0}
                  onClick={() => run(() => movePlaylistItem(playlistId, it.id, 'up'))}
                  title={t('common.moveUp')}
                >
                  ↑
                </button>
                <button
                  className="btn sm"
                  disabled={pending || i === items.length - 1}
                  onClick={() => run(() => movePlaylistItem(playlistId, it.id, 'down'))}
                  title={t('common.moveDown')}
                >
                  ↓
                </button>
                <button
                  className="btn sm danger"
                  disabled={pending}
                  onClick={() => run(() => removeFromPlaylist(playlistId, it.id))}
                >
                  {t('common.remove')}
                </button>
              </span>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
