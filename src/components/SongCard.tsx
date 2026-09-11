import Link from '@/components/LocaleLink';
import SongCover from './SongCover';
import Heart from './Heart';
import LikeButton from './LikeButton';
import AddToPlaylist from './AddToPlaylist';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import type { SongWithAuthor } from '@/lib/types';

const STATUS_KEY: Record<string, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

/** Étiquette de classement : provenance, genre… cliquable si `href` est fourni. */
export interface SongTag {
  label: string;
  href?: string;
  /** nom accessible du lien, sinon le libellé seul ne dit pas ce qu'il filtre */
  title?: string;
}

/**
 * Une chanson en carte.
 *
 * La carte n'est plus un seul `<Link>` : ni un bouton ni un lien ne peuvent
 * être imbriqués dans un lien. Le lien principal couvre la carte par un
 * `::after` étiré (`.card-hit`) ; les étiquettes et le bouton « j'aime »
 * repassent au-dessus. Cliquer la carte ouvre la chanson, cliquer une
 * étiquette filtre le catalogue, cliquer le cœur ne fait que liker.
 *
 * `likes === null` = la page appelante n'a pas chargé les compteurs : on
 * n'affiche alors aucun contrôle plutôt qu'un zéro trompeur.
 */
export default async function SongCard({
  song,
  showStatus = false,
  tags = [],
  likes = null,
  liked = false,
  canLike = false,
  playlists = null
}: {
  song: SongWithAuthor;
  showStatus?: boolean;
  tags?: SongTag[];
  likes?: number | null;
  liked?: boolean;
  /** un visiteur non connecté voit le compteur, pas le bouton */
  canLike?: boolean;
  /**
   * Playlists du membre : passées, la carte offre « ＋ ». `null` = la page
   * appelante ne les a pas chargées, ou personne n'est connecté.
   */
  playlists?: { id: string; name: string }[] | null;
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

        {tags.map((tag) =>
          tag.href ? (
            <Link key={tag.label} className="badge tag-link" href={tag.href} title={tag.title}>
              {tag.label}
            </Link>
          ) : (
            <span key={tag.label} className="badge">
              {tag.label}
            </span>
          )
        )}

        {song.visibility === 'private' && <span className="badge private">{t('badge.private')}</span>}
        {showStatus && song.visibility !== 'private' && (
          <span className={`badge ${song.status}`}>{t(STATUS_KEY[song.status])}</span>
        )}
        {song.has_tab && <span className="badge tab">{t('badge.tab')}</span>}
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

        <span className="foot-acts">
          {playlists && (
            <AddToPlaylist songId={song.id} songTitle={song.title} playlists={playlists} compact />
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
        </span>
      </div>
    </article>
  );
}
