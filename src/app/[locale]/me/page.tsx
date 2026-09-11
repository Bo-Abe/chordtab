import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { signInPath } from '@/lib/locale-path';
import { getViewMode } from '@/lib/view-server';
import SongCard from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import SongCover from '@/components/SongCover';
import SongRowActions from '@/components/SongRowActions';
import PlaylistManager from '@/components/PlaylistManager';
import ViewToggle from '@/components/ViewToggle';
import BulkSongList from '@/components/BulkSongList';
import { listCountries } from '@/lib/countries-server';
import { listGenres } from '@/lib/genres-server';
import { songHref } from '@/lib/queue';
import type { MessageKey, Translate } from '@/lib/i18n';
import type { ViewMode } from '@/lib/view';
import type { Playlist, Song, SongWithAuthor } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('me.title') };
}

const VIEWS: { key: string; label: MessageKey }[] = [
  { key: 'chansons', label: 'me.tab.songs' },
  { key: 'favoris', label: 'me.tab.favorites' },
  { key: 'playlists', label: 'me.tab.playlists' }
];

const STATUS_KEY: Record<string, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

export default async function MePage({
  searchParams
}: {
  searchParams: Promise<{ vue?: string; envoye?: string }>;
}) {
  const { vue = 'chansons', envoye } = await searchParams;
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/me'));

  const view = await getViewMode();
  const supabase = await createClient();

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">
            {session.profile?.display_name || session.user.email}
            {session.profile?.username && ` · @${session.profile.username}`}
          </div>
          <h1>{t('me.title')}</h1>
        </div>
        <div className="row">
          <Link className="btn" href="/me/profil">{t('me.profileLink')}</Link>
          <Link className="btn primary" href="/nouveau">{t('me.addSong')}</Link>
        </div>
      </div>

      {envoye && (
        <div className="state-bar" style={{ borderColor: 'var(--ok-rule)' }}>
          <span className="success">{t('me.submitted')}</span>
        </div>
      )}

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="tabs" style={{ marginBottom: 0, flex: 1 }}>
          {VIEWS.map((v) => (
            <Link key={v.key} href={`/me?vue=${v.key}`} className={vue === v.key ? 'active' : ''}>
              {t(v.label)}
            </Link>
          ))}
        </div>
        {vue !== 'playlists' && (
          <div style={{ paddingBottom: 8 }}>
            <ViewToggle mode={view} />
          </div>
        )}
      </div>

      <div style={{ marginTop: 22 }}>
        {vue === 'chansons' && (await MySongs(supabase, session.user.id, t, view))}
        {vue === 'favoris' && (await MyFavorites(supabase, session.user.id, t, view))}
        {vue === 'playlists' && (await MyPlaylists(supabase, session.user.id))}
      </div>
    </main>
  );
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function MySongs(supabase: SupabaseClient, userId: string, t: Translate, view: ViewMode) {
  const { data } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)')
    .eq('author_id', userId)
    .order('updated_at', { ascending: false });

  const songs = (data ?? []) as SongWithAuthor[];
  if (!songs.length) return <p className="muted">{t('me.noSongs')}</p>;

  // listes de référence de la barre groupée ; inutiles en cartes, où la
  // sélection multiple n'existe pas
  const [countries, genres] =
    view === 'list' ? await Promise.all([listCountries(), listGenres()]) : [[], []];

  // en cartes, le statut passe dans la carte et les actions sous la grille
  if (view === 'cards') {
    return (
      <div className="grid">
        {songs.map((s) => (
          <div key={s.id} className="stack" style={{ gap: 8 }}>
            <SongCard song={s} showStatus />
            <div className="row" style={{ gap: 7 }}>
              <Link className="btn sm" href={`/chansons/${s.slug}/modifier`}>{t('common.edit')}</Link>
              <SongRowActions id={s.id} status={s.status} visibility={s.visibility} revision={!!s.published_at} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <BulkSongList
      countries={countries}
      genres={genres}
      rows={songs.map((s) => ({
        id: s.id,
        title: s.title,
        className: s.review_note ? 'top' : undefined,
        cells: (
          <>
            <SongCover song={s} size="thumb" />
            <div>
              <div className="row" style={{ gap: 10 }}>
                <Link className="t" href={`/chansons/${s.slug}`}>{s.title}</Link>
                {s.visibility === 'private' ? (
                  <span className="badge private">{t('badge.private')}</span>
                ) : (
                  <span className={`badge ${s.status}`}>{t(STATUS_KEY[s.status])}</span>
                )}
              </div>
              <div className="d">
                {s.artist || '—'}
                {s.song_key && <> · <span className="mono">{s.song_key}</span></>}
                {s.capo > 0 && <> · {t('rows.capo').toLowerCase()} <span className="mono">{s.capo}</span></>}
              </div>
              {s.review_note && (
                <div className={`note-box${s.status === 'rejected' ? ' bad' : ''}`}>
                  <span className="eyebrow k" style={s.status === 'rejected' ? { color: 'var(--danger)' } : undefined}>
                    {t('common.note')}
                  </span>
                  <span className="v">{s.review_note}</span>
                </div>
              )}
            </div>
            <div className="acts">
              <Link className="btn sm" href={`/chansons/${s.slug}/modifier`}>{t('common.edit')}</Link>
              <SongRowActions id={s.id} status={s.status} visibility={s.visibility} revision={!!s.published_at} />
            </div>
          </>
        )
      }))}
    />
  );
}

async function MyFavorites(supabase: SupabaseClient, userId: string, t: Translate, view: ViewMode) {
  const { data } = await supabase
    .from('favorites')
    .select('song:songs(*, author:profiles!songs_author_id_fkey(id, username, display_name))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  const songs = (data ?? [])
    .map((row) => (row as unknown as { song: SongWithAuthor | null }).song)
    .filter((s): s is SongWithAuthor => Boolean(s));

  if (!songs.length) return <p className="muted">{t('me.noFavorites')}</p>;

  // les playlists du membre, pour le bouton « ＋ » de chaque favori
  const { data: pl } = await supabase
    .from('playlists')
    .select('id, name')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false });
  const playlists = pl ?? [];

  return (
    <>
      <div className="row" style={{ marginBottom: 16 }}>
        <Link className="btn primary" href={songHref(songs[0].slug, { param: 'favoris' })}>
          {t('me.playFavorites')}
        </Link>
      </div>
      {view === 'list' ? (
        <div className="rows">
          <SongRowsHead />
          {songs.map((s) => (
            <SongRow key={s.id} song={s} playlists={playlists} />
          ))}
        </div>
      ) : (
        <div className="grid">
          {songs.map((s) => (
            <SongCard key={s.id} song={s} playlists={playlists} />
          ))}
        </div>
      )}
    </>
  );
}

async function MyPlaylists(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase
    .from('playlists')
    .select('*, playlist_items(count)')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false });

  const playlists = (data ?? []).map((p) => {
    const row = p as unknown as Playlist & { playlist_items: { count: number }[] };
    return { ...row, count: row.playlist_items?.[0]?.count ?? 0 };
  });

  return <PlaylistManager playlists={playlists} />;
}
