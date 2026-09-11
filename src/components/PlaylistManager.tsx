'use client';

import { useState, useTransition } from 'react';
import Link from '@/components/LocaleLink';
import { useRouter } from 'next/navigation';
import { createPlaylist, deletePlaylist, renamePlaylist } from '@/app/actions/playlists';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';
import type { Playlist } from '@/lib/types';

/**
 * Mes playlists : créer, publier, supprimer.
 *
 * La case « publique » est offerte **dès la création**, et chaque ligne porte
 * sa bascule. Auparavant il fallait créer la playlist, l'ouvrir, déplier
 * « Modifier » puis cocher : trois écrans pour un booléen, et personne ne
 * trouvait le chemin.
 */
export default function PlaylistManager({ playlists }: { playlists: (Playlist & { count: number })[] }) {
  const router = useRouter();
  const t = useT();
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      const res = await createPlaylist(name, isPublic);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setName('');
      setIsPublic(false);
      router.refresh();
    });

  /**
   * Bascule publique / privée.
   *
   * On renvoie le nom **et la description** existants : l'action réécrit la
   * ligne entière, omettre la description l'effacerait.
   */
  const togglePublic = (p: Playlist) =>
    startTransition(async () => {
      const res = await renamePlaylist(p.id, p.name, !p.is_public, p.description);
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap' }}>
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
        <label className="check" style={{ margin: 0, whiteSpace: 'nowrap' }}>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
          />
          <span>{t('playlist.makePublic')}</span>
        </label>
        <button className="btn primary" disabled={pending || !name.trim()} onClick={add}>
          {t('common.create')}
        </button>
        {error && <span className="error" role="alert">{error}</span>}
      </div>

      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        {t('playlist.publicHint')}
      </p>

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
              <span className="row" style={{ gap: 7 }}>
                <button
                  className={`btn sm${p.is_public ? ' on' : ''}`}
                  disabled={pending}
                  aria-pressed={p.is_public}
                  onClick={() => togglePublic(p)}
                >
                  {p.is_public ? t('playlist.makePrivate') : t('playlist.publish')}
                </button>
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
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
