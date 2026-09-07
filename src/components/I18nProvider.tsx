'use client';

import { createContext, useContext, useMemo } from 'react';
import { DEFAULT_LOCALE, translator, type Locale, type Translate } from '@/lib/i18n';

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
