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

export { CODE_RE, slugifyCode } from './slug';
