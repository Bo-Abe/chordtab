'use client';

import BulkRows, { type BulkRow } from './BulkRows';
import BulkSongEdit from './BulkSongEdit';
import type { Country, Genre } from '@/lib/types';

/**
 * Liste de chansons sélectionnable, avec sa barre d'édition groupée.
 *
 * Ce composant n'existe que pour tenir la frontière serveur / client : une
 * **fonction** ne traverse pas cette frontière, donc une page serveur ne peut
 * pas passer directement le contenu de la barre à `BulkRows`. Le défaut ne se
 * voit pas à la compilation — il lève au rendu, et seulement une fois
 * connecté. D'où ce relais, entièrement client, où la fonction reste locale.
 *
 * Les cellules des lignes, elles, traversent sans problème : ce sont des
 * `ReactNode` déjà rendus côté serveur.
 */
export default function BulkSongList({
  rows,
  countries,
  genres
}: {
  rows: BulkRow[];
  countries: Country[];
  genres: Genre[];
}) {
  return (
    <BulkRows rows={rows}>
      {(selected, clear) => (
        <BulkSongEdit ids={selected} countries={countries} genres={genres} onDone={clear} />
      )}
    </BulkRows>
  );
}
