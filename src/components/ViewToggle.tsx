'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { VIEW_COOKIE, type ViewMode } from '@/lib/view';
import { useT } from './I18nProvider';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Bascule rangées / cartes. Le mode est rendu côté serveur, donc le
 * changement passe par le cookie puis un rafraîchissement — contrairement au
 * thème, qui est purement CSS.
 */
export default function ViewToggle({ mode }: { mode: ViewMode }) {
  const router = useRouter();
  const t = useT();
  const [pending, startTransition] = useTransition();

  const change = (next: ViewMode) => {
    if (next === mode) return;
    try {
      document.cookie = `${VIEW_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    } catch {
      /* cookies refusés : on rafraîchit quand même, le défaut s'appliquera */
    }
    startTransition(() => router.refresh());
  };

  return (
    <div className="seg" role="group" aria-label={t('view.label')}>
      <button
        type="button"
        aria-pressed={mode === 'list'}
        aria-label={t('view.list')}
        title={t('view.list')}
        disabled={pending}
        onClick={() => change('list')}
      >
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <line x1="3" y1="5.5" x2="17" y2="5.5" />
          <line x1="3" y1="10" x2="17" y2="10" />
          <line x1="3" y1="14.5" x2="17" y2="14.5" />
        </svg>
      </button>
      <button
        type="button"
        aria-pressed={mode === 'cards'}
        aria-label={t('view.cards')}
        title={t('view.cards')}
        disabled={pending}
        onClick={() => change('cards')}
      >
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="3" width="6" height="6" rx="1" />
          <rect x="11" y="3" width="6" height="6" rx="1" />
          <rect x="3" y="11" width="6" height="6" rx="1" />
          <rect x="11" y="11" width="6" height="6" rx="1" />
        </svg>
      </button>
    </div>
  );
}
