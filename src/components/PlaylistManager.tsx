'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createPlaylist, deletePlaylist } from '@/app/actions/playlists';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';
import type { Playlist } from '@/lib/types';

export default function PlaylistManager({ playlists }: { playlists: (Playlist & { count: number })[] }) {
  const router = useRouter();
  const t = useT();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      const res = await createPlaylist(name);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setName('');
      router.refresh();
    });

  return (
    <div className="stack">
      <div className="row">
        <label className="visually-hidden" htmlFor="pl-new">
          {t('playlist.namePlaceholder')}
        </label>
        <input
          id="pl-new"
          className="input"
          style={{ maxWidth: 280 }}
          placeholder={t('playlist.namePlaceholder')}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn primary" disabled={pending || !name.trim()} onClick={add}>
          {t('common.create')}
        </button>
        {error && <span className="error" role="alert">{error}</span>}
      </div>

      {playlists.length === 0 ? (
        <p className="muted">{t('playlist.emptyManager')}</p>
      ) : (
        <ul className="list">
          {playlists.map((p) => (
            <li key={p.id}>
              <span>
                <Link href={`/playlists/${p.id}`}>
                  <strong>{p.name}</strong>
                </Link>{' '}
                <span className="muted">
                  · {plural(t, p.count, 'playlist.track', 'playlist.tracks')}
                </span>{' '}
                {p.is_public && <span className="badge">{t('badge.public')}</span>}
              </span>
              <button
                className="btn sm danger"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    if (!confirm(t('playlist.confirmDelete', { name: p.name }))) return;
                    const res = await deletePlaylist(p.id);
                    if (!res.ok) setError(res.error ?? t('common.error'));
                    else router.refresh();
                  })
                }
              >
                {t('common.delete')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
