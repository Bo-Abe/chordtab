import Link from '@/components/LocaleLink';
import SongCover from './SongCover';
import Heart from './Heart';
import AddToPlaylist from './AddToPlaylist';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import type { SongWithAuthor } from '@/lib/types';
import type { SongTag } from './SongCard';

const STATUS_KEY: Record<string, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

/** En-tête de colonnes du mode rangées. */
export async function SongRowsHead() {
  const { t } = await getT();
  return (
    <div className="rows-head" aria-hidden="true">
      <span />
      <span className="eyebrow">{t('rows.title')}</span>
      <span className="eyebrow">{t('rows.album')}</span>
      <span className="eyebrow">{t('rows.key')}</span>
      <span className="eyebrow">{t('rows.capo')}</span>
      <span className="eyebrow">{t('rows.video')}</span>
      <span className="eyebrow">{t('rows.by')}</span>
      <span />
    </div>
  );
}

/**
 * Une chanson en rangée tabulaire : titre, album, ton, capo, vidéo, déposant.
 * Pendant du mode cartes (`SongCard`), pour le catalogue et les favoris.
 *
 * La rangée n'est plus un seul `<a>` : un bouton ne s'imbrique pas dans un
 * lien. Le lien du titre couvre la rangée par un `::after` étiré
 * (`.row-hit`), et la dernière cellule repasse au-dessus — même montage que
 * les cartes. Cliquer la rangée ouvre la chanson, cliquer « ＋ » ajoute à une
 * playlist.
 *
 * Les étiquettes restent de simples badges, non cliquables : le filtre se
 * fait par la barre de recherche.
 */
export default async function SongRow({
  song,
  showStatus = false,
  tags = [],
  likes = null,
  playlists = null
}: {
  song: SongWithAuthor;
  showStatus?: boolean;
  tags?: SongTag[];
  likes?: number | null;
  /** playlists du membre ; `null` = pas chargées ou personne de connecté */
  playlists?: { id: string; name: string }[] | null;
}) {
  const { t } = await getT();

  return (
    <div className="row-item">
      <SongCover song={song} size="thumb" />
      <span>
        <Link className="row-hit t" href={`/chansons/${song.slug}`}>
          {song.title}
        </Link>
        <span className="a" style={{ display: 'block' }}>
          {song.artist || '—'}
          {song.visibility === 'private' && (
            <span className="badge private" style={{ marginLeft: 8 }}>{t('badge.private')}</span>
          )}
          {showStatus && song.visibility !== 'private' && (
            <span className={`badge ${song.status}`} style={{ marginLeft: 8 }}>
              {t(STATUS_KEY[song.status])}
            </span>
          )}
          {/* en rangée l'étoile suffit : le libellé complet coûtait 60 px dans
              une colonne qui en manque, et il reste lu par les lecteurs d'écran */}
          {song.featured_at && (
            <span className="badge pending" style={{ marginLeft: 8 }} title={t('badge.featuredName')}>
              <span aria-hidden="true">★</span>
              <span className="visually-hidden">{t('badge.featuredName')}</span>
            </span>
          )}
          {song.has_tab && (
            <span className="badge tab" style={{ marginLeft: 8 }}>{t('badge.tab')}</span>
          )}
          {tags.map((tag) => (
            <span key={tag.label} className="badge" style={{ marginLeft: 8 }}>
              {tag.label}
            </span>
          ))}
          {likes != null && likes > 0 && (
            <span className="badge" style={{ marginLeft: 8 }} title={t('like.count', { count: likes })}>
              <Heart /> {likes}
            </span>
          )}
        </span>
      </span>
      <span className="c">{song.album || '—'}</span>
      <span className="c mono" style={{ color: 'var(--fg)' }}>{song.song_key || '—'}</span>
      <span className="c mono">{song.capo > 0 ? song.capo : '—'}</span>
      <span>
        {song.video_url && (
          <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinejoin="round" aria-label={t('badge.video')}>
            <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" />
            <path d="M8.5 8.2 L13 10 L8.5 11.8 Z" fill="var(--accent)" stroke="none" />
          </svg>
        )}
      </span>
      <span className="c">{song.author?.display_name || song.author?.username || '—'}</span>
      <span className="row-acts">
        {playlists && (
          <AddToPlaylist songId={song.id} songTitle={song.title} playlists={playlists} compact />
        )}
      </span>
    </div>
  );
}
