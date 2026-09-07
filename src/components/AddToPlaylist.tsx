'use client';

import { useState, useTransition } from 'react';
import { addToPlaylist, createPlaylist } from '@/app/actions/playlists';
import { useT } from './I18nProvider';

interface Props {
  songId: string;
  playlists: { id: string; name: string }[];
}

/** Menu « ajouter à une playlist » avec création rapide. */
export default function AddToPlaylist({ songId, playlists }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(playlists);
  const [added, setAdded] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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

  return (
    <span className="menu-wrap">
      <button className="btn" onClick={() => setOpen((o) => !o)}>{t('playlist.add')}</button>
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
            <label className="visually-hidden" htmlFor="pl-quick">
              {t('playlist.newPlaceholder')}
            </label>
            <input
              id="pl-quick"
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
