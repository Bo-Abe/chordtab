'use client';

import { createContext, useCallback, useContext, useMemo } from 'react';
import { DEFAULT_LOCALE, translator, type Locale, type Translate } from '@/lib/i18n';
import { localePath } from '@/lib/locale-path';

interface I18n {
  locale: Locale;
  t: Translate;
}

const Ctx = createContext<I18n>({ locale: DEFAULT_LOCALE, t: translator(DEFAULT_LOCALE) });

/** Rend la langue disponible aux composants clients, sous l'arbre du layout. */
export default function I18nProvider({
  locale,
  children
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ locale, t: translator(locale) }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  return useContext(Ctx);
}

/** Raccourci : `const t = useT()`. */
export function useT(): Translate {
  return useContext(Ctx).t;
}

/**
 * Préfixe un chemin interne de la langue courante, côté client.
 *
 * `<Link>` s'en charge tout seul ; ce hook sert aux navigations impératives,
 * où il n'y a pas de composant pour le faire — `router.push`, `router.replace`.
 */
export function useLocalePath(): (path: string) => string {
  const { locale } = useI18n();
  return useCallback((path: string) => localePath(locale, path), [locale]);
}
