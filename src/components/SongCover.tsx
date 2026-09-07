import { resolveCover } from '@/lib/cover';
import { getT } from '@/lib/i18n-server';

interface Props {
  song: { slug: string; title: string; cover_url?: string | null; video_url?: string | null };
  size?: 'thumb' | 'full';
  className?: string;
}

/**
 * Image de la chanson : envoyée par l'auteur, sinon miniature YouTube,
 * sinon image générée depuis le titre.
 */
export default async function SongCover({ song, size = 'thumb', className }: Props) {
  const { t } = await getT();
  const cover = resolveCover(song);
  const src = size === 'thumb' ? cover.thumb : cover.src;

  return (
    // next/image n'apporte rien ici : les miniatures YouTube sont déjà
    // dimensionnées et l'image générée est un SVG.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={t('song.coverAlt', { title: song.title })}
      className={`song-cover${className ? ` ${className}` : ''}`}
      loading="lazy"
      decoding="async"
    />
  );
}
