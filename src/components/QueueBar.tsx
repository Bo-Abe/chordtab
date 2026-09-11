'use client';

import Link from '@/components/LocaleLink';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeFromPlaylist } from '@/app/actions/playlists';
import type { QueueNav } from '@/lib/queue';
import { useLocalePath, useT } from './I18nProvider';

export type { QueueNav };

interface Props {
  queue: QueueNav;
  autoNext: boolean;
  onAutoNextChange: (v: boolean) => void;
}

const LOOP_ICON = { off: '↻', all: '↻', one: '↻¹' } as const;

/**
 * Barre de file de lecture : position, précédent/suivant, aléatoire,
 * répétition, enchaînement, et retrait de la chanson en cours.
 *
 * Aléatoire et répétition sont des **liens**, pas des boutons : leur état vit
 * dans l'URL, donc un rechargement, un partage ou un retour arrière
 * retrouvent la même lecture. Seul « enchaîner » est une préférence locale —
 * elle décrit l'utilisateur, pas la file.
 */
export default function QueueBar({ queue, autoNext, onAutoNextChange }: Props) {
  const t = useT();
  const router = useRouter();
  const lp = useLocalePath();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const shuffleOn = queue.mix != null;

  /** Retirer la chanson jouée : on enchaîne aussitôt, sinon on sort de la file. */
  const removeCurrent = () => {
    if (!queue.removable) return;
    startTransition(async () => {
      const res = await removeFromPlaylist(queue.removable!.playlistId, queue.removable!.songId);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      router.push(lp(queue.nextHref ?? queue.listHref));
    });
  };

  return (
    <div className="queue-bar">
      <Link href={queue.listHref} className="muted">{queue.label}</Link>
      <span className="muted">· {queue.index + 1}/{queue.total}</span>

      <span className="spacer" />

      {error && <span className="error" role="alert">{error}</span>}

      {queue.removable && (
        <button
          className="btn sm danger"
          onClick={removeCurrent}
          disabled={pending}
          title={t('queue.removeCurrent')}
        >
          {t('queue.removeCurrent')}
        </button>
      )}

      <Link
        className={`btn sm${shuffleOn ? ' on' : ''}`}
        href={queue.shuffleHref}
        aria-pressed={shuffleOn}
        title={shuffleOn ? t('queue.shuffleOff') : t('queue.shuffleOn')}
      >
        ⤮ <span className="visually-hidden">{shuffleOn ? t('queue.shuffleOff') : t('queue.shuffleOn')}</span>
      </Link>

      <Link
        className={`btn sm${queue.loop !== 'off' ? ' on' : ''}`}
        href={queue.loopHref}
        title={t(`queue.loop.${queue.loop}`)}
      >
        {LOOP_ICON[queue.loop]}
        <span className="visually-hidden">{t(`queue.loop.${queue.loop}`)}</span>
      </Link>

      {queue.prevHref ? (
        <Link className="btn sm" href={queue.prevHref}>‹ {t('common.prev')}</Link>
      ) : (
        <button className="btn sm" disabled>‹ {t('common.prev')}</button>
      )}
      {queue.nextHref ? (
        <Link className="btn sm" href={queue.nextHref}>{t('common.next')} ›</Link>
      ) : (
        <button className="btn sm" disabled>{t('common.next')} ›</button>
      )}

      <label className="check" style={{ alignItems: 'center' }}>
        <input type="checkbox" checked={autoNext} onChange={(e) => onAutoNextChange(e.target.checked)} />
        <span>{t('queue.autoNext')}</span>
      </label>
    </div>
  );
}
