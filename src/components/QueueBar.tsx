'use client';

import Link from 'next/link';
import { useT } from './I18nProvider';

export interface QueueNav {
  label: string;
  href: string;
  index: number; // 0-based
  total: number;
  prevHref: string | null;
  nextHref: string | null;
}

interface Props {
  queue: QueueNav;
  autoNext: boolean;
  onAutoNextChange: (v: boolean) => void;
}

/** Barre de file de lecture : position, précédent/suivant, enchaînement. */
export default function QueueBar({ queue, autoNext, onAutoNextChange }: Props) {
  const t = useT();

  return (
    <div className="queue-bar">
      <Link href={queue.href} className="muted">{queue.label}</Link>
      <span className="muted">· {queue.index + 1}/{queue.total}</span>

      <span className="spacer" />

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
