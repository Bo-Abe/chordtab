/**
 * Provenance d'une chanson. La liste vit en base (`countries`) et non dans le
 * code : un administrateur la met à jour depuis /admin/pays, sans
 * redéploiement. Ce n'est volontairement pas une liste de pays au sens strict
 * — on y mélange pays et régions.
 */

import type { Locale } from './i18n';
import type { Country } from './types';

/** Libellé dans la langue courante. */
export function countryLabel(country: Pick<Country, 'label_fr' | 'label_en'>, locale: Locale) {
  return locale === 'fr' ? country.label_fr : country.label_en;
}

/**
 * Libellé depuis une ligne de `songs_listing`, qui porte déjà les deux
 * traductions — évite une requête par chanson affichée.
 */
export function listingCountryLabel(
  row: { country_fr: string | null; country_en: string | null },
  locale: Locale
): string | null {
  return (locale === 'fr' ? row.country_fr : row.country_en) ?? null;
}

/** Code proposé pour un nouveau libellé : minuscules, sans accent ni espace. */
export function slugifyCode(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export const CODE_RE = /^[a-z][a-z0-9_-]{1,31}$/;
