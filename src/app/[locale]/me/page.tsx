import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { applyFilters, readFilters, type FilterQuery, type Filters } from '@/lib/song-filters';
import { listingToSong } from '@/lib/song-listing';
import { listAuthors } from '@/lib/authors-server';
import SongFilterBar from '@/components/SongFilterBar';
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
import type { Playlist, Song, SongListing } from '@/lib/types';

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
  searchParams: Promise<FilterQuery & { vue?: string; envoye?: string }>;
}) {
  const params = await searchParams;
  const { vue = 'chansons', envoye } = params;
  /*
   * Le déposant n'a aucun sens sur « mes chansons » : elles sont toutes à vous.
   * On l'écrase plutôt que de l'ignorer — une URL forgée à la main porterait
   * sinon un filtre invisible à l'écran, et la liste paraîtrait vide sans
   * raison.
   */
  const filters: Filters = { ...readFilters(params), ...(vue === 'chansons' ? { auteur: '' } : {}) };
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
        {vue === 'chansons' && (await MySongs(supabase, session.user.id, t, view, filters))}
        {vue === 'favoris' && (await MyFavorites(supabase, session.user.id, t, view, filters))}
        {vue === 'playlists' && (await MyPlaylists(supabase, session.user.id))}
      </div>
    </main>
  );
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

/** Un filtre est-il posé ? (le tri ne compte pas : il ne cache rien) */
const isFiltered = (f: Filters) =>
  Boolean(f.q || f.genre || f.pays || f.tab || f.auteur || f.statut);

async function MySongs(
  supabase: SupabaseClient,
  userId: string,
  t: Translate,
  view: ViewMode,
  f: Filters
) {
  /*
   * `songs_listing` plutôt que `songs` : c'est la vue que lit le catalogue, et
   * les trois écrans filtrent donc les mêmes colonnes. Elle est en
   * `security_invoker`, donc la policy `songs_select` s'applique avec votre
   * identité — brouillons compris, puisqu'ils sont à vous. Le `eq` sur
   * `author_id` n'est pas la barrière, seulement le cadrage de l'écran.
   */
  const [countries, genres] = await Promise.all([listCountries(), listGenres()]);

  let query = supabase
    .from('songs_listing')
    .select('*', { count: 'exact' })
    .eq('author_id', userId);
  query = applyFilters(query, f);
  const { data, count } = await query.order('updated_at', { ascending: false });

  const songs = (data ?? []) as SongListing[];
  const total = count ?? 0;

  const bar = (
    <SongFilterBar
      base="/me"
      filters={f}
      countries={countries}
      genres={genres}
      show={{ statut: true, tab: true }}
      hidden={{ vue: 'chansons' }}
      total={total}
      view={view}
    />
  );

  if (!songs.length) {
    return (
      <>
        {bar}
        {/* « aucun résultat » et « aucune chanson » ne veulent pas dire la même
            chose : le premier se corrige en effaçant les filtres, le second en
            déposant un morceau */}
        <p className="muted">{isFiltered(f) ? t('common.noResult') : t('me.noSongs')}</p>
      </>
    );
  }

  // en cartes, le statut passe dans la carte et les actions sous la grille
  if (view === 'cards') {
    return (
      <>
        {bar}
        <div className="grid">
          {songs.map((s) => (
            <div key={s.id} className="stack" style={{ gap: 8 }}>
              <SongCard song={listingToSong(s)} showStatus />
              <div className="row" style={{ gap: 7 }}>
                <Link className="btn sm" href={`/chansons/${s.slug}/modifier`}>{t('common.edit')}</Link>
                <SongRowActions id={s.id} status={s.status} visibility={s.visibility} revision={!!s.published_at} />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      {bar}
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
    </>
  );
}

async function MyFavorites(
  supabase: SupabaseClient,
  userId: string,
  t: Translate,
  view: ViewMode,
  f: Filters
) {
  const [countries, genres, authors] = await Promise.all([
    listCountries(),
    listGenres(),
    listAuthors(supabase)
  ]);

  /*
   * Deux requêtes plutôt qu'une jointure filtrée : la table `favorites` porte
   * l'ordre (le plus récent d'abord) mais aucune des colonnes qu'on filtre.
   * On prend donc les identifiants ici, les chansons dans la vue — et on
   * rétablit l'ordre des favoris, que le `in` ne garantit pas.
   */
  const { data: fav } = await supabase
    .from('favorites')
    .select('song_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  const ids = (fav ?? []).map((row) => row.song_id);
  const rank = new Map(ids.map((id, i) => [id, i]));

  let songs: SongListing[] = [];
  if (ids.length) {
    let query = supabase.from('songs_listing').select('*').in('id', ids);
    query = applyFilters(query, f);
    const { data } = await query;
    songs = ((data ?? []) as SongListing[]).sort(
      (a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
    );
  }

  const bar = (
    <SongFilterBar
      base="/me"
      filters={f}
      countries={countries}
      genres={genres}
      authors={authors}
      show={{ auteur: true, tab: true }}
      hidden={{ vue: 'favoris' }}
      total={songs.length}
      view={view}
    />
  );

  if (!songs.length) {
    return (
      <>
        {bar}
        <p className="muted">{isFiltered(f) ? t('common.noResult') : t('me.noFavorites')}</p>
      </>
    );
  }

  // les playlists du membre, pour le bouton « ＋ » de chaque favori
  const { data: pl } = await supabase
    .from('playlists')
    .select('id, name')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false });
  const playlists = pl ?? [];

  return (
    <>
      {bar}
      <div className="row" style={{ marginBottom: 16 }}>
        <Link className="btn primary" href={songHref(songs[0].slug, { param: 'favoris' })}>
          {t('me.playFavorites')}
        </Link>
      </div>
      {view === 'list' ? (
        <div className="rows">
          <SongRowsHead />
          {songs.map((s) => (
            <SongRow key={s.id} song={listingToSong(s)} playlists={playlists} />
          ))}
        </div>
      ) : (
        <div className="grid">
          {songs.map((s) => (
            <SongCard key={s.id} song={listingToSong(s)} playlists={playlists} />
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
