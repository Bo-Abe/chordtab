'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { LOCALE_COOKIE, LOCALE_LABEL, type Locale } from '@/lib/i18n';
import { switchLocalePath } from '@/lib/locale-path';
import { useI18n } from './I18nProvider';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Drapeau français, trois bandes verticales. */
function FlagFR() {
  return (
    <svg className="flag" width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
      <rect width="18" height="12" fill="#f2f2f2" />
      <rect width="6" height="12" fill="#002654" />
      <rect x="12" width="6" height="12" fill="#ce1126" />
    </svg>
  );
}

/** Union Jack simplifié : les diagonales ne sont pas contre-changées. */
function FlagGB() {
  return (
    <svg className="flag" width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
      <clipPath id="lang-flag-gb">
        <rect width="18" height="12" />
      </clipPath>
      <g clipPath="url(#lang-flag-gb)">
        <rect width="18" height="12" fill="#012169" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#f2f2f2" strokeWidth="3" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#c8102e" strokeWidth="1.6" />
        <path d="M9 0v12M0 6h18" stroke="#f2f2f2" strokeWidth="4" />
        <path d="M9 0v12M0 6h18" stroke="#c8102e" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

const FLAG: Record<Locale, () => React.ReactElement> = { fr: FlagFR, en: FlagGB };

/**
 * Bascule de langue, un drapeau par langue.
 *
 * La langue vivant dans l'URL, changer de langue est une **navigation** : on
 * va à la même page sous l'autre préfixe, requête et paramètres conservés.
 * Rafraîchir sur place, comme avant, laisserait le visiteur sur une adresse
 * qui annonce une langue et en affiche une autre — et c'est cette adresse
 * qu'il partagerait.
 *
 * Le cookie est toujours posé : il sert aux arrivées sur une URL sans
 * préfixe, où le middleware doit choisir une langue.
 *
 * Un drapeau désigne un pays, pas une langue : le nom accessible porte la
 * langue elle-même, et `lang` sur le bouton la fait prononcer correctement.
 */
export default function LangSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();

  const change = (next: Locale) => {
    if (next === locale) return;
    try {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    } catch {
      /* cookies refusés : la navigation suffit, l'URL porte déjà la langue */
    }
    const query = search.toString();
    const target = switchLocalePath(pathname, next) + (query ? `?${query}` : '');
    startTransition(() => router.push(target));
  };

  return (
    <div className="seg flags" role="group" aria-label={t('nav.language')}>
      {(Object.keys(FLAG) as Locale[]).map((l) => {
        const Flag = FLAG[l];
        return (
          <button
            key={l}
            type="button"
            lang={l}
            aria-pressed={locale === l}
            aria-label={LOCALE_LABEL[l]}
            title={LOCALE_LABEL[l]}
            disabled={pending}
            onClick={() => change(l)}
          >
            <Flag />
          </button>
        );
      })}
    </div>
  );
}
