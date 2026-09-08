import Link from 'next/link';
import SongCover from './SongCover';
import Heart from './Heart';
import LikeButton from './LikeButton';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import type { SongWithAuthor } from '@/lib/types';

const STATUS_KEY: Record<string, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

/**
 * Une chanson en carte.
 *
 * La carte n'est plus un seul `<Link>` : un bouton ne peut pas être imbriqué
 * dans un lien. Le lien couvre la carte par un `::after` étiré (`.card-hit`),
 * et le bouton « j'aime » repasse au-dessus — cliquer la carte ouvre la
 * chanson, cliquer le cœur ne fait que liker.
 *
 * `likes === null` = la page appelante n'a pas chargé les compteurs : on
 * n'affiche alors aucun contrôle plutôt qu'un zéro trompeur.
 */
export default async function SongCard({
  song,
  showStatus = false,
  country = null,
  likes = null,
  liked = false,
  canLike = false
}: {
  song: SongWithAuthor;
  showStatus?: boolean;
  country?: string | null;
  likes?: number | null;
  liked?: boolean;
  /** un visiteur non connecté voit le compteur, pas le bouton */
  canLike?: boolean;
}) {
  const { t } = await getT();

  return (
    <article className="card song-card">
      <Link href={`/chansons/${song.slug}`} className="card-hit">
        <SongCover song={song} size="thumb" />
        <span className="t">{song.title}</span>
        {song.artist && <span className="a">{song.artist}</span>}
      </Link>

      <span className="meta">
        {song.featured_at && <span className="badge pending">{t('badge.featured')}</span>}
        {country && <span className="badge">{country}</span>}
        {song.visibility === 'private' && <span className="badge private">{t('badge.private')}</span>}
        {showStatus && song.visibility !== 'private' && (
          <span className={`badge ${song.status}`}>{t(STATUS_KEY[song.status])}</span>
        )}
        {song.song_key && <span className="badge">{t('badge.key', { value: song.song_key })}</span>}
        {song.capo > 0 && <span className="badge">{t('badge.capo', { value: song.capo })}</span>}
        {song.video_url && <span className="badge">{t('badge.video')}</span>}
      </span>

      <div className="card-foot">
        {song.author ? (
          <span className="a">
            {t('common.by')} {song.author.display_name || song.author.username}
          </span>
        ) : (
          <span />
        )}

        {likes != null &&
          (canLike ? (
            <LikeButton
              songId={song.id}
              songTitle={song.title}
              initialLiked={liked}
              initialCount={likes}
              className="btn sm"
            />
          ) : (
            <span className="like-static">
              <Heart /> {likes}
              <span className="visually-hidden"> {t('like.count', { count: likes })}</span>
            </span>
          ))}
      </div>
    </article>
  );
}
