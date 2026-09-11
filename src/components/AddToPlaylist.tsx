'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { addToPlaylist, createPlaylist } from '@/app/actions/playlists';
import { useT } from './I18nProvider';

interface Props {
  songId: string;
  playlists: { id: string; name: string }[];
  /**
   * Titre de la chanson : il donne au bouton un nom accessible distinct.
   * Vingt-quatre boutons « ＋ Playlist » sur une page de catalogue sont
   * indiscernables pour un lecteur d'écran.
   */
  songTitle?: string;
  /** version réduite, pour une carte ou une rangée de liste */
  compact?: boolean;
}

/** Menu « ajouter à une playlist » avec création rapide. */
export default function AddToPlaylist({ songId, playlists, songTitle, compact = false }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(playlists);
  const [added, setAdded] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  // le catalogue porte un menu par chanson : sans cette fermeture, cliquer
  // ailleurs les laisserait tous ouverts les uns par-dessus les autres
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const add = (playlistId: string) =>
    startTransition(async () => {
      const res = await addToPlaylist(playlistId, songId);
      if (!res.ok) setError(res.error ?? t('common.error'));
      else setAdded((a) => [...a, playlistId]);
    });

  const create = () =>
    startTransition(async () => {
      const res = await createPlaylist(newName);
      if (!res.ok || !res.id) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setList((l) => [{ id: res.id!, name: newName.trim() }, ...l]);
      setNewName('');
      await addToPlaylist(res.id, songId);
      setAdded((a) => [...a, res.id!]);
    });

  // un identifiant par chanson : plusieurs menus coexistent sur la même page
  const fieldId = `pl-quick-${songId}`;
  const label = songTitle
    ? t('playlist.addTo', { title: songTitle })
    : t('playlist.add');

  return (
    <span className="menu-wrap" ref={wrapRef}>
      <button
        className={compact ? 'btn sm' : 'btn'}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
      >
        {compact ? '＋' : t('playlist.add')}
      </button>
      {open && (
        <div className="menu stack">
          {list.length === 0 && <span className="muted">{t('playlist.none')}</span>}
          {list.map((p) => (
            <button
              key={p.id}
              className="btn"
              disabled={pending || added.includes(p.id)}
              onClick={() => add(p.id)}
            >
              {added.includes(p.id) ? `✓ ${p.name}` : p.name}
            </button>
          ))}
          <div className="row">
            <label className="visually-hidden" htmlFor={fieldId}>
              {t('playlist.newPlaceholder')}
            </label>
            <input
              id={fieldId}
              className="input"
              placeholder={t('playlist.newPlaceholder')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <button className="btn primary" disabled={pending || !newName.trim()} onClick={create}>
              {t('common.create')}
            </button>
          </div>
          {error && <span className="error" role="alert">{error}</span>}
        </div>
      )}
    </span>
  );
}
