import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import SongCard from '@/components/SongCard';
import SongRowActions from '@/components/SongRowActions';
import PlaylistManager from '@/components/PlaylistManager';
import { songHref } from '@/lib/queue';
import type { MessageKey, Translate } from '@/lib/i18n';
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
  const session = await getSessionUser();
  if (!session) redirect('/connexion?next=/me');

  const { t } = await getT();
  const supabase = await createClient();

  return (
    <main className="container">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('me.title')}</h1>
        <Link className="btn" href="/me/profil">{t('me.profileLink')}</Link>
      </div>
      {envoye && <p className="success">{t('me.submitted')}</p>}

      <div className="tabs">
        {VIEWS.map((v) => (
          <Link key={v.key} href={`/me?vue=${v.key}`} className={vue === v.key ? 'active' : ''}>
            {t(v.label)}
          </Link>
        ))}
      </div>

      {vue === 'chansons' && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <Link className="btn primary" href="/nouveau">{t('me.addSong')}</Link>
          </div>
          {await MySongs(supabase, session.user.id, t)}
        </>
      )}

      {vue === 'favoris' && (await MyFavorites(supabase, session.user.id, t))}
      {vue === 'playlists' && (await MyPlaylists(supabase, session.user.id))}
    </main>
  );
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function MySongs(supabase: SupabaseClient, userId: string, t: Translate) {
  const { data } = await supabase
    .from('songs')
    .select('*')
    .eq('author_id', userId)
    .order('updated_at', { ascending: false });

  const songs = (data ?? []) as Song[];
  if (!songs.length) return <p className="muted">{t('me.noSongs')}</p>;

  return (
    <ul className="list">
      {songs.map((s) => (
        <li key={s.id}>
          <span>
            <Link href={`/chansons/${s.slug}`}><strong>{s.title}</strong></Link>
            {s.artist && <span className="muted"> — {s.artist}</span>}{' '}
            {s.visibility === 'private' ? (
              <span className="badge private">{t('badge.private')}</span>
            ) : (
              <span className={`badge ${s.status}`}>{t(STATUS_KEY[s.status])}</span>
            )}
            {s.review_note && <div className="muted">{t('common.note')} : {s.review_note}</div>}
          </span>
          <span className="row">
            <Link className="btn sm" href={`/chansons/${s.slug}/modifier`}>{t('common.edit')}</Link>
            <SongRowActions id={s.id} status={s.status} visibility={s.visibility} />
          </span>
        </li>
      ))}
    </ul>
  );
}

async function MyFavorites(supabase: SupabaseClient, userId: string, t: Translate) {
  const { data } = await supabase
    .from('favorites')
    .select('song:songs(*, author:profiles!songs_author_id_fkey(id, username, display_name))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  const songs = (data ?? [])
    .map((row) => (row as unknown as { song: SongWithAuthor | null }).song)
    .filter((s): s is SongWithAuthor => Boolean(s));

  if (!songs.length) return <p className="muted">{t('me.noFavorites')}</p>;
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <Link className="btn primary" href={songHref(songs[0].slug, 'favoris')}>
          {t('me.playFavorites')}
        </Link>
      </div>
      <div className="grid">
        {songs.map((s) => (
          <SongCard key={s.id} song={s} />
        ))}
      </div>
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
