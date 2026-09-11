import { cookies, headers } from 'next/headers';
import {
  PATH_HEADER,
  languageAlternates,
  localePath,
  splitLocale,
  toCanonical
} from './locale-path';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, translator, type Locale, type Translate } from './i18n';

/** Langue courante, lue dans le cookie posé par le middleware ou le sélecteur. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Fonction de traduction pour un composant serveur. */
export async function getT(): Promise<{ locale: Locale; t: Translate }> {
  const locale = await getLocale();
  return { locale, t: translator(locale) };
}

/**
 * Chemin **canonique** de la page courante, tel que le middleware l'a
 * transmis. `/en/songs/x` ressort en `/chansons/x` : c'est la forme que
 * `languageAlternates()` sait décliner dans les deux langues.
 *
 * Retombe sur `/` quand l'en-tête manque — un rendu hors requête, par exemple.
 */
export async function currentPath(): Promise<string> {
  const store = await headers();
  const raw = store.get(PATH_HEADER);
  if (!raw) return '/';
  const { locale, rest } = splitLocale(raw);
  return toCanonical(rest, locale ?? DEFAULT_LOCALE);
}

/**
 * Canonique et `hreflang` d'une page.
 *
 * `rest` est le chemin sans préfixe. `canonicalRest` sert au seul cas où
 * l'adresse canonique diffère de l'adresse demandée : une recherche
 * `?q=…` pointe vers `/chansons` nu, sans quoi chaque requête créerait une
 * page indexable de plus.
 *
 * Les métadonnées Next se fusionnent champ par champ, et `alternates` est
 * remplacé en bloc par l'enfant : une page qui ne déclarerait que sa
 * canonique perdrait ses `hreflang`. D'où cet objet complet, à utiliser
 * partout où `alternates` est écrit.
 */
export async function alternatesFor(rest: string, canonicalRest = rest) {
  const locale = await getLocale();
  return {
    canonical: localePath(locale, canonicalRest),
    languages: languageAlternates(rest)
  };
}
