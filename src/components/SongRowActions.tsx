'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteSong, submitSong } from '@/app/actions/songs';
import { useT } from './I18nProvider';
import type { SongStatus, SongVisibility } from '@/lib/types';

export default function SongRowActions({
  id,
  status,
  visibility = 'public',
  revision = false
}: {
  id: string;
  status: SongStatus;
  visibility?: SongVisibility;
  /** déjà publiée une fois : on demande une republication, pas une validation */
  revision?: boolean;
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
    <span className="row">
      {visibility === 'public' && (status === 'draft' || status === 'rejected') && (
        <button className="btn sm primary" disabled={pending} onClick={() => run(() => submitSong(id))}>
          {revision ? t('editor.resubmit') : t('me.submitForReview')}
        </button>
      )}
      <button
        className="btn sm danger"
        disabled={pending}
        onClick={() => {
          if (confirm(t('me.confirmDeleteSong'))) run(() => deleteSong(id));
        }}
      >
        {t('common.delete')}
      </button>
      {error && <span className="error" role="alert">{error}</span>}
    </span>
  );
}
