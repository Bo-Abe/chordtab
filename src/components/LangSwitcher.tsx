'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { LOCALES, LOCALE_COOKIE, LOCALE_LABEL, type Locale } from '@/lib/i18n';
import { useI18n } from './I18nProvider';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Sélecteur de langue. Le choix vit dans un cookie lisible côté serveur, donc
 * le rendu serveur repart dans la bonne langue après `router.refresh()`.
 */
export default function LangSwitcher() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();

  const change = (next: Locale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    startTransition(() => router.refresh());
  };

  return (
    <select
      className="chrome-select"
      aria-label={t('nav.language')}
      title={t('nav.language')}
      value={locale}
      disabled={pending}
      onChange={(e) => change(e.target.value as Locale)}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {l.toUpperCase()} · {LOCALE_LABEL[l]}
        </option>
      ))}
    </select>
  );
}
