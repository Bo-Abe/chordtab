import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { plural } from '@/lib/i18n';
import PlaylistItems from '@/components/PlaylistItems';
import { songHref } from '@/lib/queue';
import { youtubeQueueUrl } from '@/lib/youtube';
import type { Playlist, Song } from '@/lib/types';

interface Params { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('playlists').select('name').eq('id', id).maybeSingle();
  return { title: data?.name ?? 'Playlist' };
}

export default async function PlaylistPage({ params }: Params) {
  const { id } = await params;
  const { t } = await getT();
  const supabase = await createClient();
  const session = await getSessionUser();

  const { data: playlistRow } = await supabase.from('playlists').select('*').eq('id', id).maybeSingle();
  const playlist = playlistRow as Playlist | null;
  if (!playlist) notFound();

  const { data: itemRows } = await supabase
    .from('playlist_items')
    .select('position, song:songs(*)')
    .eq('playlist_id', id)
    .order('position', { ascending: true });

  const items = (itemRows ?? [])
    .map((r) => r as unknown as { position: number; song: Song | null })
    .filter((r): r is { position: number; song: Song } => Boolean(r.song));

  const isOwner = session?.user.id === playlist.owner_id;
  // playlist YouTube anonyme : aucune API, aucun compte requis
  const ytQueue = youtubeQueueUrl(items.map(({ song }) => song.video_url));

  return (
    <main className="container">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>{playlist.name}</h1>
          <p className="muted">
            {plural(t, items.length, 'playlist.track', 'playlist.tracks')}
            {playlist.is_public ? t('playlist.publicSuffix') : t('playlist.privateSuffix')}
          </p>
          {ytQueue && ytQueue.count < ytQueue.total && (
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
              {t('playlist.youtubeTruncated', { count: ytQueue.count, total: ytQueue.total })}
            </p>
          )}
        </div>
        <div className="row">
          {items.length > 0 && (
            <Link className="btn primary" href={songHref(items[0].song.slug, `playlist:${playlist.id}`)}>
              {t('playlist.play')}
            </Link>
          )}
          {ytQueue && (
            <a
              className="btn"
              href={ytQueue.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('playlist.youtube')}
              <span className="visually-hidden"> {t('common.newWindow')}</span>
            </a>
          )}
          <Link className="btn" href="/me?vue=playlists">{t('playlist.mine')}</Link>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="muted">{t('playlist.emptyHint')}</p>
      ) : (
        <PlaylistItems
          playlistId={playlist.id}
          isOwner={isOwner}
          items={items.map(({ song }) => ({
            id: song.id,
            slug: song.slug,
            title: song.title,
            artist: song.artist
          }))}
        />
      )}
    </main>
  );
}
