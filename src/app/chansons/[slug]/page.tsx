import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import SongViewer from '@/components/SongViewer';
import FavoriteButton from '@/components/FavoriteButton';
import AddToPlaylist from '@/components/AddToPlaylist';
import SongCover from '@/components/SongCover';
import { resolveCover } from '@/lib/cover';
import type { QueueNav } from '@/components/QueueBar';
import { loadQueue, parseQueueParam, songHref } from '@/lib/queue';
import type { Song, SongWithAuthor } from '@/lib/types';

interface Params { params: Promise<{ slug: string }> }

async function fetchSong(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)')
    .eq('slug', slug)
    .maybeSingle();
  return (data as SongWithAuthor | null) ?? null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const { t } = await getT();
  const song = await fetchSong(slug);
  if (!song) return { title: t('song.notFound') };
  const title = song.artist ? `${song.title} — ${song.artist}` : song.title;
  const cover = resolveCover(song);
  const indexable = song.status === 'published' && song.visibility === 'public';
  return {
    title,
    description: t('meta.songDescription', {
      title: song.title,
      artist: song.artist ? t('meta.songArtistSuffix', { artist: song.artist }) : ''
    }),
    robots: indexable ? undefined : { index: false, follow: false },
    openGraph: { title, type: 'article', images: [{ url: cover.src }] }
  };
}

const STATUS_MESSAGE: Record<string, MessageKey | ''> = {
  draft: 'song.state.draft',
  pending: 'song.state.pending',
  rejected: 'song.state.rejected',
  published: ''
};

export default async function SongPage({
  params,
  searchParams
}: Params & { searchParams: Promise<{ file?: string; auto?: string }> }) {
  const { slug } = await params;
  const { file, auto } = await searchParams;
  const { t } = await getT();
  const song = await fetchSong(slug);
  if (!song) notFound();

  const session = await getSessionUser();
  const isOwner = session?.user.id === song.author_id;
  const isAdmin = session?.profile?.role === 'admin';

  let favorited = false;
  let playlists: { id: string; name: string }[] = [];
  if (session) {
    const supabase = await createClient();
    const [fav, pl] = await Promise.all([
      supabase.from('favorites').select('song_id').eq('user_id', session.user.id).eq('song_id', song.id).maybeSingle(),
      supabase.from('playlists').select('id, name').eq('owner_id', session.user.id).order('updated_at', { ascending: false })
    ]);
    favorited = !!fav.data;
    playlists = pl.data ?? [];
  }

  // file de lecture (playlist ou favoris) transmise par `?file=`
  let queueNav: QueueNav | null = null;
  const ctx = parseQueueParam(file);
  if (ctx) {
    const supabase = await createClient();
    const queue = await loadQueue(supabase, ctx, session?.user.id ?? null, t);
    const index = queue?.items.findIndex((i) => i.slug === song.slug) ?? -1;
    if (queue && index >= 0) {
      const prev = index > 0 ? queue.items[index - 1] : null;
      const next = index < queue.items.length - 1 ? queue.items[index + 1] : null;
      queueNav = {
        label: queue.label,
        href: queue.href,
        index,
        total: queue.items.length,
        prevHref: prev ? songHref(prev.slug, queue.param, true) : null,
        nextHref: next ? songHref(next.slug, queue.param, true) : null
      };
    }
  }

  const stateKey = STATUS_MESSAGE[song.status];

  return (
    <main className="container">
      <div className="song-head song-hero">
        <SongCover song={song} size="thumb" className="hero-cover" />
        <div>
          <h1>{song.title}</h1>
          {song.artist && <div className="sub">{song.artist}</div>}
          <div className="tags">
            {song.visibility === 'private' && <span className="badge private">{t('badge.private')}</span>}
            {song.album && <span className="badge">{song.album}</span>}
            {song.year && <span className="badge">{song.year}</span>}
            {song.song_key && <span className="badge">{t('badge.key', { value: song.song_key })}</span>}
            {song.capo > 0 && <span className="badge">{t('badge.capo', { value: song.capo })}</span>}
            {song.author && (
              <Link className="badge" href={`/membres/${song.author.username}`}>
                {t('common.by')} {song.author.display_name || song.author.username}
              </Link>
            )}
          </div>
        </div>
      </div>

      {song.status !== 'published' && song.visibility !== 'private' && (
        <div className="card" style={{ margin: '14px 0' }}>
          <span className={`badge ${song.status}`}>{song.status}</span>{' '}
          {stateKey && t(stateKey)}
          {song.review_note && (
            <p className="muted" style={{ marginBottom: 0 }}>
              {t('song.moderatorNote')} : {song.review_note}
            </p>
          )}
        </div>
      )}

      <SongViewer song={song as Song} queue={queueNav} autoplay={auto === '1'}>
        {session ? (
          <>
            <FavoriteButton songId={song.id} initial={favorited} />
            <AddToPlaylist songId={song.id} playlists={playlists} />
          </>
        ) : (
          <Link className="btn" href={`/connexion?next=/chansons/${song.slug}`}>
            {t('song.signInToSave')}
          </Link>
        )}
        {(isOwner || isAdmin) && (
          <Link className="btn" href={`/chansons/${song.slug}/modifier`}>{t('song.edit')}</Link>
        )}
      </SongViewer>
    </main>
  );
}
