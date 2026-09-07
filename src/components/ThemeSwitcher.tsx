'use client';

import { useEffect, useState } from 'react';
import { THEME_COOKIE, type Theme } from '@/lib/theme';
import { useT } from './I18nProvider';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Bascule sombre / clair. Le changement est appliqué tout de suite sur
 * `<html data-theme>` — aucun aller-retour serveur, la bascule est purement
 * CSS. Le cookie ne sert qu'au rendu serveur suivant.
 *
 * `initial` vaut `null` tant que rien n'a été choisi : c'est alors le réglage
 * du navigateur qui s'applique, et on l'interroge après hydratation pour
 * marquer le bon bouton.
 */
export default function ThemeSwitcher({ initial }: { initial: Theme | null }) {
  const t = useT();
  const [theme, setTheme] = useState<Theme | null>(initial);
  const [systemIsDark, setSystemIsDark] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // sans choix enregistré, l'état affiché est celui que le navigateur impose
  const active: Theme | null =
    theme ?? (systemIsDark === null ? null : systemIsDark ? 'dark' : 'light');

  const change = (next: Theme) => {
    if (next === active) return;
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    } catch {
      /* cookies refusés : le choix reste valable pour cet affichage */
    }
  };

  return (
    <div className="seg" role="group" aria-label={t('theme.label')}>
      <button
        type="button"
        aria-pressed={active === 'light'}
        aria-label={t('theme.light')}
        title={t('theme.light')}
        onClick={() => change('light')}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="3.6" />
          <path d="M10 1.6v2M10 16.4v2M1.6 10h2M16.4 10h2M4.1 4.1l1.4 1.4M14.5 14.5l1.4 1.4M15.9 4.1l-1.4 1.4M5.5 14.5l-1.4 1.4" />
        </svg>
      </button>
      <button
        type="button"
        aria-pressed={active === 'dark'}
        aria-label={t('theme.dark')}
        title={t('theme.dark')}
        onClick={() => change('dark')}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16.2 12.4A6.8 6.8 0 0 1 7.6 3.8a6.8 6.8 0 1 0 8.6 8.6Z" />
        </svg>
      </button>
    </div>
  );
}
