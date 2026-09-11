'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bulkModerate } from '@/app/actions/admin';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';

/**
 * Barre de modération groupée : publier ou dépublier une sélection, avec un
 * motif commun.
 *
 * Le motif est exigé pour une dépublication — il part chez l'auteur, qui doit
 * savoir ce qu'on lui reproche — et facultatif pour une publication. Le bouton
 * est désactivé tant qu'il manque, et son `title` dit pourquoi : un bouton
 * grisé sans explication est une impasse.
 *
 * Dépublier demande confirmation. Publier, non : c'est l'issue attendue de la
 * file d'attente, et une dépublication groupée se rattrape ligne à ligne,
 * péniblement.
 */
export default function BulkModeration({
  ids,
  onDone
}: {
  ids: string[];
  onDone: () => void;
}) {
  const router = useRouter();
  const t = useT();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: 'publish' | 'unpublish') =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      const res = await bulkModerate(ids, action, note);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setNotice(plural(t, res.updated ?? 0, 'bulk.doneOne', 'bulk.doneMany'));
      setNote('');
      onDone();
      router.refresh();
    });

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <span className="field" style={{ flex: '1 1 280px' }}>
          <label htmlFor="bulk-note">{t('admin.notePlaceholder')}</label>
          <input
            id="bulk-note"
            className="input"
            placeholder={t('admin.notePlaceholder')}
            value={note}
            disabled={pending}
            onChange={(e) => setNote(e.target.value)}
          />
        </span>

        <button className="btn primary" disabled={pending} onClick={() => run('publish')}>
          {t('bulk.publish', { count: ids.length })}
        </button>

        <button
          className="btn danger"
          disabled={pending || !note.trim()}
          title={note.trim() ? undefined : t('admin.noteRequired')}
          onClick={() => {
            if (confirm(t('bulk.confirmUnpublish', { count: ids.length }))) run('unpublish');
          }}
        >
          {t('bulk.unpublish', { count: ids.length })}
        </button>
      </div>

      <span className="muted" style={{ fontSize: 12.5 }}>
        {t('bulk.moderationHint')}
      </span>

      {notice && <span className="success" role="status">{notice}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
