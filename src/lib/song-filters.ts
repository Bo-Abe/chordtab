import { parseSort, DEFAULT_SORT, type Sort } from './sort';
import type { SongStatus } from './types';

/**
 * Recherche et filtres du catalogue, partagés avec « mon espace » et la
 * modération.
 *
 * Les trois écrans lisent les mêmes paramètres d'URL, avec les mêmes noms et
 * la même validation. Écrits trois fois, ils auraient divergé au premier
 * ajustement — et un filtre qui ne se comporte pas pareil d'un écran à l'autre
 * est pire qu'un filtre absent : on croit avoir cherché.
 *
 * Les trois écrans n'affichent pas les mêmes contrôles pour autant. Le
 * déposant n'a aucun sens dans « mon espace », où tout est à vous ; le statut
 * n'en a aucun dans le catalogue, qui ne montre que du publié. C'est
 * `SongFilterBar` qui décide de ce qui s'affiche, pas ce module : ici on sait
 * lire et écrire chaque filtre, indépendamment de qui s'en sert.
 */
export interface FilterQuery {
  q?: string;
  page?: string;
  tri?: string;
  genre?: string;
  pays?: string;
  tab?: string;
  auteur?: string;
  statut?: string;
}

/** Filtres actifs, déjà nettoyés. */
export interface Filters {
  q: string;
  genre: string;
  pays: string;
  /** ne garder que les chansons réellement transcrites */
  tab: boolean;
  /** nom d'utilisateur du déposant */
  auteur: string;
  /** état de publication ; `''` = tous */
  statut: SongStatus | '';
  sort: Sort;
}

/** Code d'une table de référence : `genres.code`, `countries.code`. */
const CODE_RE = /^[a-z][a-z0-9_-]{1,31}$/;

/** `username` est un slug : lettres minuscules, chiffres et traits d'union. */
const USERNAME_RE = /^[a-z0-9][a-z0-9-]{0,38}$/;

const STATUSES: SongStatus[] = ['draft', 'pending', 'published', 'rejected'];

function isStatus(value: string): value is SongStatus {
  return (STATUSES as string[]).includes(value);
}

export function readFilters(params: FilterQuery): Filters {
  const statut = params.statut ?? '';
  return {
    q: (params.q ?? '').trim(),
    // les codes viennent de l'URL : on ne garde que ce qui a la bonne forme,
    // le reste ne doit pas atteindre la requête
    genre: CODE_RE.test(params.genre ?? '') ? params.genre! : '',
    pays: CODE_RE.test(params.pays ?? '') ? params.pays! : '',
    tab: params.tab === '1',
    auteur: USERNAME_RE.test(params.auteur ?? '') ? params.auteur! : '',
    statut: isStatus(statut) ? statut : '',
    sort: parseSort(params.tri)
  };
}

export function isDefault(f: Filters): boolean {
  return (
    !f.q && !f.genre && !f.pays && !f.tab && !f.auteur && !f.statut && f.sort === DEFAULT_SORT
  );
}

/**
 * Conserve recherche, filtres et tri d'un lien à l'autre.
 *
 * `extra` porte ce qui n'est pas un filtre mais appartient quand même à
 * l'adresse : l'onglet de « mon espace » (`vue`), celui de la modération
 * (`statut`). Sans lui, filtrer depuis un onglet renverrait à l'onglet par
 * défaut — un formulaire GET remplace toute la chaîne de requête, il ne la
 * complète pas.
 */
export function filterHref(
  base: string,
  f: Filters,
  page = 1,
  extra?: Record<string, string>
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (value) params.set(key, value);
  }
  if (f.q) params.set('q', f.q);
  if (f.genre) params.set('genre', f.genre);
  if (f.pays) params.set('pays', f.pays);
  if (f.tab) params.set('tab', '1');
  if (f.auteur) params.set('auteur', f.auteur);
  if (f.statut) params.set('statut', f.statut);
  if (f.sort !== DEFAULT_SORT) params.set('tri', f.sort);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/**
 * Ce qu'un constructeur de requête doit savoir faire pour être filtrable.
 *
 * Décrit par sa forme plutôt que par le type de Supabase : les trois écrans
 * interrogent la même vue mais n'en font pas le même usage (compte exact ici,
 * pagination là), et ces variantes ne partagent pas un type nommé. La
 * contrainte reste vérifiée à la compilation.
 */
interface Filterable<Q> {
  or(filters: string): Q;
  eq(column: never, value: never): Q;
}

/**
 * Pose les filtres sur une requête déjà commencée.
 *
 * L'appelant garde la main sur la source (`songs_listing`), les colonnes et
 * les restrictions propres à son écran — publié et public pour le catalogue,
 * un auteur pour « mon espace ». Ici on n'ajoute que ce que l'utilisateur a
 * demandé.
 */
export function applyFilters<Q extends Filterable<Q>>(query: Q, f: Filters): Q {
  let out = query;
  if (f.q) {
    // `%` et `,` sont la syntaxe même du filtre PostgREST : laissés tels quels,
    // une recherche sur « 50%, live » deviendrait plusieurs conditions
    const term = f.q.replace(/[%,]/g, ' ');
    out = out.or(`title.ilike.%${term}%,artist.ilike.%${term}%,album.ilike.%${term}%`);
  }
  const eq = (column: string, value: unknown) =>
    (out.eq as unknown as (c: string, v: unknown) => Q)(column, value);

  if (f.genre) out = eq('genre', f.genre);
  if (f.pays) out = eq('country', f.pays);
  // `has_tab` est une colonne générée : le filtre porte sur la base, pas sur
  // une relecture du contenu page par page
  if (f.tab) out = eq('has_tab', true);
  if (f.auteur) out = eq('author_username', f.auteur);
  if (f.statut) out = eq('status', f.statut);
  return out;
}
