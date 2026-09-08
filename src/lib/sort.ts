/**
 * Tri du catalogue. Le choix voyage dans l'URL (`?tri=`) plutôt que dans un
 * cookie : une liste triée doit rester partageable telle quelle.
 *
 * Les colonnes visées appartiennent à la vue `songs_listing`, qui porte déjà
 * le nom de l'auteur et le nombre de « j'aime » — le tri se fait en base, pas
 * après pagination, sinon il ne trierait que la page affichée.
 */

import type { Locale, MessageKey } from './i18n';

export const SORTS = ['recent', 'titre', 'artiste', 'pays', 'aime'] as const;
export type Sort = (typeof SORTS)[number];

export const DEFAULT_SORT: Sort = 'recent';

export function isSort(value: unknown): value is Sort {
  return typeof value === 'string' && (SORTS as readonly string[]).includes(value);
}

export function parseSort(value: string | undefined): Sort {
  return isSort(value) ? value : DEFAULT_SORT;
}

export const SORT_LABEL: Record<Sort, MessageKey> = {
  recent: 'sort.recent',
  titre: 'sort.title',
  artiste: 'sort.artist',
  pays: 'sort.country',
  aime: 'sort.likes'
};

export interface SortOrder {
  column: string;
  ascending: boolean;
}

const ORDER: Record<Sort, SortOrder> = {
  recent: { column: 'created_at', ascending: false },
  titre: { column: 'title', ascending: true },
  // « artiste » = l'interprète de la chanson, pas le membre qui l'a déposée
  artiste: { column: 'artist', ascending: true },
  // remplacé par le libellé traduit, voir sortOrder()
  pays: { column: 'country_fr', ascending: true },
  aime: { column: 'likes_count', ascending: false }
};

/**
 * Colonne principale ; `title` départage toujours en second.
 *
 * La provenance se trie sur le **libellé traduit** et non sur le code : en
 * anglais, `autre` se rangerait avant `europe` alors que « Other » vient après
 * « Europe ».
 */
export function sortOrder(sort: Sort, locale: Locale): SortOrder {
  if (sort === 'pays') {
    return { column: locale === 'fr' ? 'country_fr' : 'country_en', ascending: true };
  }
  return ORDER[sort];
}
