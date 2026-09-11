'use client';

import Link from '@/components/LocaleLink';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { approveSong, rejectSong, toggleFeatured, unpublishSong } from '@/app/actions/admin';
import { useT } from './I18nProvider';
import type { SongStatus } from '@/lib/types';

export default function ModerationRow({
  id,
  slug,
  status,
  featured = false
}: {
  id: string;
  slug: string;
  status: SongStatus;
  /** déjà mise en avant : le bouton devient un retrait */
  featured?: boolean;
}) {
  const router = useRouter();
  const t = useT();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  return (
    <div className="row" style={{ width: '100%' }}>
      <Link className="btn sm" href={`/chansons/${slug}`}>{t('common.open')}</Link>

      {status !== 'published' && (
        <button className="btn sm primary" disabled={pending} onClick={() => run(() => approveSong(id, note))}>
          {t('admin.approve')}
        </button>
      )}

      {status === 'published' ? (
        <button
          className="btn sm danger"
          disabled={pending}
          onClick={() => run(() => unpublishSong(id, note))}
        >
          {t('admin.unpublish')}
        </button>
      ) : (
        <button
          className="btn sm danger"
          disabled={pending || !note.trim()}
          onClick={() => run(() => rejectSong(id, note))}
          title={note.trim() ? '' : t('admin.noteRequired')}
        >
          {t('admin.reject')}
        </button>
      )}

      {/* la mise en avant n'a de sens que sur une chanson visible */}
      {status === 'published' && (
        <button
          className={`btn sm${featured ? ' on' : ''}`}
          disabled={pending}
          aria-pressed={featured}
          onClick={() => run(() => toggleFeatured(id, !featured))}
        >
          {featured ? t('admin.unfeature') : t('admin.feature')}
        </button>
      )}

      <label className="visually-hidden" htmlFor={`note-${id}`}>
        {t('admin.notePlaceholder')}
      </label>
      <input
        id={`note-${id}`}
        className="input"
        style={{ maxWidth: 320 }}
        placeholder={t('admin.notePlaceholder')}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
