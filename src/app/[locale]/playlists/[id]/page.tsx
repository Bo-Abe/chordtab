import Link from '@/components/LocaleLink';
import { notFound } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { plural } from '@/lib/i18n';
import PlaylistItems, { type PlaylistRow } from '@/components/PlaylistItems';
import PlaylistActions from '@/components/PlaylistActions';
import { newMix, shuffled, songHref } from '@/lib/queue';
import { resolveCover } from '@/lib/cover';
import { youtubeQueueUrl } from '@/lib/youtube';
import type { Playlist, Song } from '@/lib/types';

interface Params {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ en?: string }>;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from('playlists')
    .select('name, description, is_public')
    .eq('id', id)
    .maybeSingle();
  return {
    title: data?.name ?? 'Playlist',
    description: data?.description ?? undefined,
    // une playlist privée ne doit pas finir dans un index
    robots: data?.is_public ? undefined : { index: false, follow: false }
  };
}

export default async function PlaylistPage({ params, searchParams }: Params) {
  const { id } = await params;
  const { en } = await searchParams;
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

  const songs = items.map(({ song }) => song);
  const isOwner = session?.user.id === playlist.owner_id;
  const param = `playlist:${playlist.id}`;

  // on ne nomme le propriétaire que sur la playlist de quelqu'un d'autre
  let ownerName: string | null = null;
  if (!isOwner) {
    const { data: owner } = await supabase
      .from('profiles')
      .select('username, display_name')
      .eq('id', playlist.owner_id)
      .maybeSingle();
    ownerName = owner?.display_name || owner?.username || null;
  }

  // playlist YouTube anonyme : aucune API, aucun compte requis
  const ytQueue = youtubeQueueUrl(songs.map((song) => song.video_url));

  // vignette : la première chanson qui porte une image, pas forcément la
  // première tout court — une playlist ne mérite pas une pochette générique
  // parce que son morceau d'ouverture n'a pas de vidéo
  const illustrated = songs.find((song) => song.cover_url || song.video_url) ?? songs[0];
  const cover = illustrated ? resolveCover(illustrated) : null;

  // « aléatoire » = une graine tirée ici, qui part dans le lien : la même
  // permutation servira à toute la lecture
  const mix = newMix();
  const firstShuffled = songs.length > 0 ? shuffled(songs, mix)[0] : null;

  const rows: PlaylistRow[] = songs.map((song) => ({
    id: song.id,
    slug: song.slug,
    title: song.title,
    artist: song.artist,
    cover_url: song.cover_url,
    video_url: song.video_url
  }));

  return (
    <main className="container">
      <header className="playlist-head">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="playlist-cover" src={cover.src} alt="" />
        ) : (
          <div className="playlist-cover empty" aria-hidden="true">♫</div>
        )}

        <div className="playlist-id">
          <div className="eyebrow">
            {playlist.is_public ? t('badge.public') : t('playlist.privateLabel')}
          </div>
          <h1>{playlist.name}</h1>
          {playlist.description && <p className="lead">{playlist.description}</p>}
          <p className="muted">
            {plural(t, songs.length, 'playlist.track', 'playlist.tracks')}
            {ownerName && <> · {t('playlist.byOwner', { name: ownerName })}</>}
          </p>

          <div className="row playlist-cta">
            {songs.length > 0 && (
              <>
                <Link className="btn primary" href={songHref(songs[0].slug, { param })}>
                  {t('playlist.play')}
                </Link>
                {songs.length > 1 && firstShuffled && (
                  <Link className="btn" href={songHref(firstShuffled.slug, { param, mix })}>
                    {t('playlist.shuffle')}
                  </Link>
                )}
                <Link className="btn" href={`/playlists/${playlist.id}/recueil`}>
                  {t('playlist.songbook')}
                </Link>
              </>
            )}
            {ytQueue && (
              <a className="btn" href={ytQueue.url} target="_blank" rel="noopener noreferrer">
                {t('playlist.youtube')}
                <span className="visually-hidden"> {t('common.newWindow')}</span>
              </a>
            )}
          </div>

          {ytQueue && ytQueue.count < ytQueue.total && (
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
              {t('playlist.youtubeTruncated', { count: ytQueue.count, total: ytQueue.total })}
            </p>
          )}

          <PlaylistActions
            playlist={{
              id: playlist.id,
              name: playlist.name,
              description: playlist.description,
              is_public: playlist.is_public
            }}
            isOwner={isOwner}
            canCopy={Boolean(session)}
          />
        </div>
      </header>

      {songs.length === 0 ? (
        <p className="muted">{t('playlist.emptyHint')}</p>
      ) : (
        <PlaylistItems
          playlistId={playlist.id}
          isOwner={isOwner}
          items={rows}
          currentSlug={en ?? null}
        />
      )}

      <p className="muted" style={{ marginTop: 24 }}>
        <Link href="/me?vue=playlists">{t('playlist.mine')}</Link>
        {' · '}
        <Link href="/playlists">{t('playlist.browse')}</Link>
      </p>
    </main>
  );
}
