'use client';

import Link from '@/components/LocaleLink';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  playNextInPlaylist,
  removeFromPlaylist,
  reorderPlaylist,
  sortPlaylist,
  type PlaylistSort
} from '@/app/actions/playlists';
import { resolveCover } from '@/lib/cover';
import { songHref } from '@/lib/queue';
import { useT } from './I18nProvider';

export interface PlaylistRow {
  id: string;
  slug: string;
  title: string;
  artist: string;
  cover_url: string | null;
  video_url: string | null;
}

interface Props {
  playlistId: string;
  items: PlaylistRow[];
  isOwner: boolean;
  /** chanson en cours de lecture, transmise par `?en=<slug>` */
  currentSlug?: string | null;
}

const SORTS: { key: PlaylistSort; label: 'playlist.sortTitle' | 'playlist.sortArtist' | 'playlist.sortAdded' }[] = [
  { key: 'titre', label: 'playlist.sortTitle' },
  { key: 'artiste', label: 'playlist.sortArtist' },
  { key: 'ajout', label: 'playlist.sortAdded' }
];

/**
 * Les morceaux d'une playlist : réordonnancement, retrait, « lire ensuite ».
 *
 * Le glisser-déposer est doublé de boutons ↑ ↓ à dessein. Une liste qui ne
 * se réordonne qu'à la souris est inutilisable au clavier et avec un lecteur
 * d'écran ; les deux chemins mènent au même appel serveur, qui reçoit
 * toujours l'ordre complet.
 */
export default function PlaylistItems({ playlistId, items, isOwner, currentSlug = null }: Props) {
  const router = useRouter();
  const t = useT();
  const [rows, setRows] = useState(items);
  const [dragging, setDragging] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // la page se revalide après chaque action : on resynchronise l'ordre local
  useEffect(() => setRows(items), [items]);

  const param = `playlist:${playlistId}`;

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, revert?: PlaylistRow[]) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        if (revert) setRows(revert);
        return;
      }
      setError(null);
      router.refresh();
    });

  /** Applique un nouvel ordre : affichage immédiat, écriture ensuite. */
  const apply = (next: PlaylistRow[]) => {
    const before = rows;
    setRows(next);
    run(() => reorderPlaylist(playlistId, next.map((r) => r.id)), before);
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = rows.slice();
    [next[index], next[target]] = [next[target], next[index]];
    apply(next);
  };

  const drop = (onto: string) => {
    if (!dragging || dragging === onto) return;
    const from = rows.findIndex((r) => r.id === dragging);
    const to = rows.findIndex((r) => r.id === onto);
    if (from < 0 || to < 0) return;
    const next = rows.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragging(null);
    apply(next);
  };

  const currentId = rows.find((r) => r.slug === currentSlug)?.id ?? null;

  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}

      {isOwner && rows.length > 1 && (
        <div className="row playlist-sort">
          <span className="eyebrow">{t('playlist.sortLabel')}</span>
          {SORTS.map((s) => (
            <button
              key={s.key}
              className="btn sm"
              disabled={pending}
              onClick={() => run(() => sortPlaylist(playlistId, s.key))}
            >
              {t(s.label)}
            </button>
          ))}
        </div>
      )}

      <ol className="playlist-rows">
        {rows.map((row, i) => {
          const cover = resolveCover(row);
          const isCurrent = row.slug === currentSlug;
          return (
            <li
              key={row.id}
              className={`playlist-row${isCurrent ? ' current' : ''}${dragging === row.id ? ' dragging' : ''}`}
              draggable={isOwner}
              onDragStart={() => setDragging(row.id)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => isOwner && e.preventDefault()}
              onDrop={() => drop(row.id)}
            >
              <span className="pos" aria-hidden="true">
                {isCurrent ? '▶' : i + 1}
              </span>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="thumb" src={cover.thumb} alt="" loading="lazy" decoding="async" />

              <span className="who">
                <Link href={songHref(row.slug, { param })} className="t">
                  {row.title}
                </Link>
                {row.artist && <span className="muted">{row.artist}</span>}
                {isCurrent && <span className="visually-hidden">{t('playlist.nowPlaying')}</span>}
              </span>

              {isOwner && (
                <span className="row acts">
                  {currentId && !isCurrent && (
                    <button
                      className="btn sm"
                      disabled={pending}
                      title={t('playlist.playNext')}
                      onClick={() => run(() => playNextInPlaylist(playlistId, row.id, currentId))}
                    >
                      {t('playlist.playNext')}
                    </button>
                  )}
                  <button
                    className="btn sm"
                    disabled={pending || i === 0}
                    onClick={() => move(i, -1)}
                    title={t('common.moveUp')}
                    aria-label={`${t('common.moveUp')} — ${row.title}`}
                  >
                    ↑
                  </button>
                  <button
                    className="btn sm"
                    disabled={pending || i === rows.length - 1}
                    onClick={() => move(i, 1)}
                    title={t('common.moveDown')}
                    aria-label={`${t('common.moveDown')} — ${row.title}`}
                  >
                    ↓
                  </button>
                  <button
                    className="btn sm danger"
                    disabled={pending}
                    aria-label={`${t('common.remove')} — ${row.title}`}
                    onClick={() => run(() => removeFromPlaylist(playlistId, row.id))}
                  >
                    {t('common.remove')}
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
