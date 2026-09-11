'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { duplicatePlaylist, renamePlaylist } from '@/app/actions/playlists';
import { useLocalePath, useT } from './I18nProvider';

interface Props {
  playlist: {
    id: string;
    name: string;
    description: string | null;
    is_public: boolean;
  };
  isOwner: boolean;
  /** dupliquer demande un compte : la copie atterrit dans le sien */
  canCopy: boolean;
}

/**
 * Partager, copier, modifier une playlist.
 *
 * Le lien copié est construit depuis `window.location`, jamais depuis une
 * variable d'environnement : une préversion doit partager son propre
 * domaine, pas celui de la production.
 */
export default function PlaylistActions({ playlist, isOwner, canCopy }: Props) {
  const t = useT();
  const router = useRouter();
  const lp = useLocalePath();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(playlist.name);
  const [description, setDescription] = useState(playlist.description ?? '');
  const [isPublic, setIsPublic] = useState(playlist.is_public);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // presse-papier refusé (contexte non sécurisé, permission) : on le dit
      setError(t('playlist.copyFailed'));
    }
  };

  const save = () =>
    startTransition(async () => {
      const res = await renamePlaylist(playlist.id, name, isPublic, description);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setError(null);
      setEditing(false);
      router.refresh();
    });

  const duplicate = () =>
    startTransition(async () => {
      const res = await duplicatePlaylist(playlist.id);
      if (!res.ok || !res.id) {
        setError(res.error ?? t('common.error'));
        return;
      }
      router.push(lp(`/playlists/${res.id}`));
    });

  return (
    <div className="stack" style={{ marginTop: 10 }}>
      <div className="row">
        <button className="btn sm" onClick={copyLink}>
          {copied ? t('playlist.linkCopied') : t('playlist.copyLink')}
        </button>
        {canCopy && (
          <button className="btn sm" onClick={duplicate} disabled={pending}>
            {t('playlist.duplicate')}
          </button>
        )}
        {isOwner && (
          <button
            className={`btn sm${editing ? ' on' : ''}`}
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
          >
            {t('playlist.edit')}
          </button>
        )}
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {isOwner && editing && (
        <div className="card stack">
          <div className="field">
            <label htmlFor="pl-name">{t('playlist.namePlaceholder')}</label>
            <input
              id="pl-name"
              className="input"
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="pl-desc">{t('playlist.description')}</label>
            <textarea
              id="pl-desc"
              className="input"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <span>{t('playlist.makePublic')}</span>
          </label>
          <div className="row">
            <button className="btn primary" onClick={save} disabled={pending || !name.trim()}>
              {t('common.save')}
            </button>
            <button className="btn" onClick={() => setEditing(false)} disabled={pending}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
