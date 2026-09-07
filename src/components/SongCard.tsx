import Link from 'next/link';
import SongCover from './SongCover';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import type { SongWithAuthor } from '@/lib/types';

const STATUS_KEY: Record<string, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

export default async function SongCard({
  song,
  showStatus = false
}: {
  song: SongWithAuthor;
  showStatus?: boolean;
}) {
  const { t } = await getT();

  return (
    <Link href={`/chansons/${song.slug}`} className="card song-card">
      <SongCover song={song} size="thumb" />
      <span className="t">{song.title}</span>
      {song.artist && <span className="a">{song.artist}</span>}
      <span className="meta">
        {song.visibility === 'private' && <span className="badge private">{t('badge.private')}</span>}
        {showStatus && song.visibility !== 'private' && (
          <span className={`badge ${song.status}`}>{t(STATUS_KEY[song.status])}</span>
        )}
        {song.song_key && <span className="badge">{t('badge.key', { value: song.song_key })}</span>}
        {song.capo > 0 && <span className="badge">{t('badge.capo', { value: song.capo })}</span>}
        {song.video_url && <span className="badge">{t('badge.video')}</span>}
      </span>
      {song.author && (
        <span className="a">
          {t('common.by')} {song.author.display_name || song.author.username}
        </span>
      )}
    </Link>
  );
}
