'use client';

import { useState, useTransition } from 'react';
import { toggleFavorite } from '@/app/actions/favorites';
import { useT } from './I18nProvider';

export default function FavoriteButton({ songId, initial }: { songId: string; initial: boolean }) {
  const t = useT();
  const [favorited, setFavorited] = useState(initial);
  const [pending, startTransition] = useTransition();

  return (
    <button
      className={`btn${favorited ? ' on' : ''}`}
      disabled={pending}
      title={favorited ? t('viewer.removeFavorite') : t('viewer.addFavorite')}
      onClick={() =>
        startTransition(async () => {
          const res = await toggleFavorite(songId);
          if (res.ok) setFavorited(!!res.favorited);
        })
      }
    >
      {favorited ? t('viewer.favorited') : t('viewer.favorite')}
    </button>
  );
}
