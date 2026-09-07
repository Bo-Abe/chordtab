'use client';

import { useEffect, useState } from 'react';
import { THEMES, THEME_COOKIE, type Theme } from '@/lib/theme';
import { useT } from './I18nProvider';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Sélecteur de thème. Le changement est appliqué tout de suite sur
 * `<html data-theme>` — aucun aller-retour serveur, la bascule est purement
 * CSS. Le cookie ne sert qu'au rendu serveur suivant, pour éviter le
 * clignotement au chargement.
 *
 * L'option « système » indique vers quoi elle résout, sinon rien ne
 * distingue « système » de « clair » quand le navigateur est en clair.
 */
export default function ThemeSwitcher({ initial }: { initial: Theme }) {
  const t = useT();
  const [theme, setTheme] = useState<Theme>(initial);
  const [systemIsDark, setSystemIsDark] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const change = (next: Theme) => {
    if (next === theme) return;
    setTheme(next);

    const root = document.documentElement;
    if (next === 'system') root.removeAttribute('data-theme');
    else root.dataset.theme = next;

    try {
      document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    } catch {
      /* cookies refusés : le choix reste valable pour cet affichage */
    }
  };

  // avant l'hydratation on ne connaît pas le réglage du navigateur : on
  // affiche « Système » tout court plutôt qu'une valeur qui sauterait
  const systemLabel =
    systemIsDark === null
      ? t('theme.system')
      : t('theme.systemResolved', {
          value: systemIsDark ? t('theme.dark').toLowerCase() : t('theme.light').toLowerCase()
        });

  const label: Record<Theme, string> = {
    system: systemLabel,
    dark: t('theme.dark'),
    light: t('theme.light')
  };

  return (
    <select
      className="chrome-select"
      aria-label={t('theme.label')}
      title={t('theme.label')}
      value={theme}
      onChange={(e) => change(e.target.value as Theme)}
    >
      {THEMES.map((v) => (
        <option key={v} value={v}>
          {label[v]}
        </option>
      ))}
    </select>
  );
}
