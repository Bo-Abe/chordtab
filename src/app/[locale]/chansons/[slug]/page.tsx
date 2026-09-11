import Link from '@/components/LocaleLink';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { alternatesFor, getT } from '@/lib/i18n-server';
import type { MessageKey } from '@/lib/i18n';
import SongViewer from '@/components/SongViewer';
import FavoriteButton from '@/components/FavoriteButton';
import AddToPlaylist from '@/components/AddToPlaylist';
import LikeButton from '@/components/LikeButton';
import Heart from '@/components/Heart';
import SongCover from '@/components/SongCover';
import { resolveCover } from '@/lib/cover';
import { absolute, absoluteIn, breadcrumbLd, jsonLd, songLd } from '@/lib/seo';
import type { QueueNav } from '@/lib/queue';
import { loadQueue, parseLoop, parseMix, parseQueueParam, queueNav } from '@/lib/queue';
import { countryLabel } from '@/lib/countries';
import type { Country, Genre, Song, SongWithAuthor } from '@/lib/types';

/** Chanson + auteur + libellés de provenance embarqués. */
type SongPageRow = SongWithAuthor & {
  countryRef: Pick<Country, 'label_fr' | 'label_en'> | null;
  genreRef: Pick<Genre, 'label'> | null;
};

interface Params { params: Promise<{ slug: string }> }

async function fetchSong(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('songs')
    .select(
      '*, author:profiles!songs_author_id_fkey(id, username, display_name), countryRef:countries(label_fr, label_en), genreRef:genres(label)'
    )
    .eq('slug', slug)
    .maybeSingle();
  return (data as SongPageRow | null) ?? null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const { locale, t } = await getT();
  const song = await fetchSong(slug);
  if (!song) return { title: t('song.notFound'), robots: { index: false, follow: false } };
  const title = song.artist ? `${song.title} — ${song.artist}` : song.title;
  const cover = resolveCover(song);
  const indexable = song.status === 'published' && song.visibility === 'public';
  return {
    title,
    description: t('meta.songDescription', {
      title: song.title,
      artist: song.artist ? t('meta.songArtistSuffix', { artist: song.artist }) : ''
    }),
    alternates: await alternatesFor(`/chansons/${song.slug}`),
    robots: indexable ? undefined : { index: false, follow: false },
    openGraph: {
      title,
      type: 'article',
      url: absoluteIn(locale, `/chansons/${song.slug}`),
      images: [{ url: cover.src, width: 1200, height: 630, alt: song.title }]
    },
    twitter: { card: 'summary_large_image', title, images: [cover.src] }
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
}: Params & {
  searchParams: Promise<{ file?: string; auto?: string; mix?: string; loop?: string }>;
}) {
  const { slug } = await params;
  const { file, auto, mix, loop } = await searchParams;
  const { locale, t } = await getT();
  const song = await fetchSong(slug);
  if (!song) notFound();

  const session = await getSessionUser();
  const isOwner = session?.user.id === song.author_id;
  const isAdmin = session?.profile?.role === 'admin';

  // le décompte est public ; savoir si *on* aime demande la session
  const likeClient = await createClient();
  const { count: likeCount } = await likeClient
    .from('song_likes')
    .select('*', { count: 'exact', head: true })
    .eq('song_id', song.id);

  let favorited = false;
  let liked = false;
  let playlists: { id: string; name: string }[] = [];
  if (session) {
    const supabase = await createClient();
    const [fav, pl, like] = await Promise.all([
      supabase.from('favorites').select('song_id').eq('user_id', session.user.id).eq('song_id', song.id).maybeSingle(),
      supabase.from('playlists').select('id, name').eq('owner_id', session.user.id).order('updated_at', { ascending: false }),
      supabase.from('song_likes').select('song_id').eq('user_id', session.user.id).eq('song_id', song.id).maybeSingle()
    ]);
    favorited = !!fav.data;
    playlists = pl.data ?? [];
    liked = !!like.data;
  }

  // file de lecture (playlist ou favoris) transmise par `?file=`,
  // avec ses réglages : `?mix=` pour l'ordre aléatoire, `?loop=` pour la
  // répétition. Tout est relu de l'URL à chaque rendu, rien n'est mémorisé.
  let nav: QueueNav | null = null;
  const ctx = parseQueueParam(file);
  if (ctx) {
    const supabase = await createClient();
    const play = { mix: parseMix(mix), loop: parseLoop(loop) };
    const queue = await loadQueue(supabase, ctx, session?.user.id ?? null, t, play);

    // « retirer de la file » n'a de sens que sur une playlist dont on est
    // propriétaire : sur les favoris d'un autre, ou sans session, rien
    let ownedSongId: string | null = null;
    if (ctx.kind === 'playlist' && session) {
      const { data: owned } = await supabase
        .from('playlists')
        .select('id')
        .eq('id', ctx.id)
        .eq('owner_id', session.user.id)
        .maybeSingle();
      if (owned) ownedSongId = song.id;
    }

    if (queue) nav = queueNav(queue, song.slug, play, ownedSongId);
  }

  const stateKey = STATUS_MESSAGE[song.status];

  return (
    <main className="container">
      {song.status === 'published' && song.visibility === 'public' && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLd(
                songLd({
                  title: song.title,
                  artist: song.artist,
                  album: song.album,
                  year: song.year,
                  slug: song.slug,
                  coverUrl: absolute(resolveCover(song).src),
                  updatedAt: song.updated_at,
                  author: song.author
                    ? {
                        username: song.author.username,
                        display_name: song.author.display_name
                      }
                    : null,
                  locale
                })
              )
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLd(
                breadcrumbLd(locale, [
                  { name: t('nav.brand'), path: '/' },
                  { name: t('songs.title'), path: '/chansons' },
                  { name: song.title, path: `/chansons/${song.slug}` }
                ])
              )
            }}
          />
        </>
      )}
      <div className="song-head song-hero">
        <SongCover song={song} size="thumb" className="hero-cover" />
        <div>
          <div className="eyebrow">
            {[song.artist, song.album, song.year].filter(Boolean).join(' · ')}
          </div>
          <h1>{song.title}</h1>
          <div className="song-meta">
            {song.song_key && (
              <span className="pair">
                <span className="eyebrow">{t('viewer.key')}</span>
                <span className="v">{song.song_key}</span>
              </span>
            )}
            {song.song_key && song.capo > 0 && <span className="sep" />}
            {song.capo > 0 && (
              <span className="pair">
                <span className="eyebrow">{t('viewer.capo')}</span>
                <span className="v">{song.capo}</span>
              </span>
            )}
            {song.countryRef && (
              <>
                <span className="sep" />
                <span className="pair">
                  <span className="eyebrow">{t('editor.field.country')}</span>
                  <span className="v">{countryLabel(song.countryRef, locale)}</span>
                </span>
              </>
            )}
            {song.genreRef && (
              <>
                <span className="sep" />
                <span className="pair">
                  <span className="eyebrow">{t('editor.field.genre')}</span>
                  <span className="v">{song.genreRef.label}</span>
                </span>
              </>
            )}
            {song.featured_at && (
              <>
                <span className="sep" />
                <span className="badge pending">{t('badge.featured')}</span>
              </>
            )}
            {song.visibility === 'private' && (
              <>
                <span className="sep" />
                <span className="badge private">{t('badge.private')}</span>
              </>
            )}
            {song.author && (
              <>
                <span className="sep" />
                <Link className="who" href={`/membres/${song.author.username}`}>
                  <span className="muted">
                    {t('common.by')} {song.author.display_name || song.author.username}
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {song.status !== 'published' && song.visibility !== 'private' && (
        <div className="state-bar">
          <span className={`badge ${song.status}`}>{song.status}</span>
          {stateKey && <span>{t(stateKey)}</span>}
          {song.review_note && (
            <span className="muted" style={{ width: '100%' }}>
              {t('song.moderatorNote')} : {song.review_note}
            </span>
          )}
        </div>
      )}

      <SongViewer song={song as Song} queue={nav} autoplay={auto === '1'}>
        {session ? (
          <>
            <LikeButton
              songId={song.id}
              initialLiked={liked}
              initialCount={likeCount ?? 0}
            />
            <FavoriteButton songId={song.id} initial={favorited} />
            <AddToPlaylist songId={song.id} playlists={playlists} />
          </>
        ) : (
          <>
            <span className="btn" aria-label={t('like.count', { count: likeCount ?? 0 })}>
              <Heart /> {likeCount ?? 0}
            </span>
            <Link className="btn" href={`/connexion?next=/chansons/${song.slug}`}>
              {t('song.signInToSave')}
            </Link>
          </>
        )}
        {(isOwner || isAdmin) && (
          <Link className="btn" href={`/chansons/${song.slug}/modifier`}>{t('song.edit')}</Link>
        )}
      </SongViewer>
    </main>
  );
}
