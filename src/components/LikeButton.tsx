'use client';

import { useState, useTransition } from 'react';
import { toggleLike } from '@/app/actions/likes';
import { useT } from './I18nProvider';
import Heart from './Heart';

/**
 * Un « j'aime » par membre. Le bouton est un interrupteur : re-cliquer le
 * retire. Un visiteur non connecté voit le décompte mais pas de bouton — c'est
 * la page qui décide, ce composant n'est monté que pour un membre.
 *
 * `songTitle` sert dans une liste : vingt-quatre boutons nommés « Aimer cette
 * chanson » sont indistinguables au lecteur d'écran.
 */
export default function LikeButton({
  songId,
  songTitle,
  initialLiked,
  initialCount,
  className = 'btn'
}: {
  songId: string;
  songTitle?: string;
  initialLiked: boolean;
  initialCount: number;
  className?: string;
}) {
  const t = useT();
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const label = songTitle
    ? t(liked ? 'like.removeFrom' : 'like.addTo', { title: songTitle })
    : t(liked ? 'like.remove' : 'like.add');

  return (
    <>
      <button
        className={`${className}${liked ? ' on' : ''}`}
        disabled={pending}
        aria-pressed={liked}
        aria-label={label}
        title={label}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await toggleLike(songId);
            if (!res.ok) {
              setError(res.error ?? t('common.error'));
              return;
            }
            setLiked(Boolean(res.liked));
            setCount(res.count ?? count);
          })
        }
      >
        <Heart filled={liked} /> {count}
      </button>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
