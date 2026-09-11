'use client';

import BulkRows, { type BulkRow } from './BulkRows';
import BulkModeration from './BulkModeration';

/**
 * File de modération sélectionnable, avec sa barre groupée.
 *
 * Même rôle que `BulkSongList` : un relais client, parce qu'une fonction ne
 * traverse pas la frontière serveur / client. Voir le commentaire là-bas.
 */
export default function BulkModerationList({ rows }: { rows: BulkRow[] }) {
  return (
    <BulkRows rows={rows}>
      {(selected, clear) => <BulkModeration ids={selected} onDone={clear} />}
    </BulkRows>
  );
}
