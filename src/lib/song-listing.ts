import type { SongListing, SongWithAuthor } from './types';

/**
 * Adapte une ligne de `songs_listing` à ce qu'attendent les composants.
 *
 * La vue est plate — `author_id`, `author_username`, `author_name` — parce
 * qu'une vue SQL n'imbrique rien ; les cartes et les lignes, elles, attendent
 * un auteur imbriqué, comme le renvoie un `select` avec jointure. Les trois
 * écrans qui lisent la vue ont besoin de la même conversion, d'où ce seul
 * endroit plutôt qu'une fonction locale recopiée à chaque page.
 */
export function listingToSong(row: SongListing): SongWithAuthor {
  return {
    ...row,
    author: {
      id: row.author_id,
      username: row.author_username,
      display_name: row.author_name
    }
  };
}
