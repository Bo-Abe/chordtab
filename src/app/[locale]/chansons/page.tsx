import Link from '@/components/LocaleLink';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { alternatesFor, getT } from '@/lib/i18n-server';

import { getViewMode } from '@/lib/view-server';
import { listingCountryLabel } from '@/lib/countries';
import { listCountries } from '@/lib/countries-server';
import { listGenres } from '@/lib/genres-server';
import { listAuthors } from '@/lib/authors-server';
import { SORTS, SORT_LABEL, sortOrder } from '@/lib/sort';
import {
  applyFilters,
  filterHref,
  isDefault,
  readFilters,
  type FilterQuery,
  type Filters
} from '@/lib/song-filters';
import SongFilterBar from '@/components/SongFilterBar';
import { listingToSong } from '@/lib/song-listing';
import SongCard, { type SongTag } from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import ViewToggle from '@/components/ViewToggle';
import type { SongListing } from '@/lib/types';

/** Conserve recherche, filtres et tri d'un lien à l'autre. */
const href = (f: Filters, page = 1) => filterHref('/chansons', f, page);

export async function generateMetadata({ searchParams }: { searchParams: Promise<FilterQuery> }) {
  const params = await searchParams;
  const { t } = await getT();
  const f = readFilters(params);
  const num = Math.max(1, Number(params.page) || 1);
  // recherche, filtre et tri ne doivent pas créer autant d'URL indexables que
  // de combinaisons : seule la liste par défaut est canonique
  const canonical = !isDefault(f)
    ? '/chansons'
    : num > 1
      ? `/chansons?page=${num}`
      : '/chansons';
  return {
    title: t('songs.title'),
    // le chemin réel porte les `hreflang`, la canonique pointe la liste nue
    alternates: await alternatesFor('/chansons', canonical),
    robots: isDefault(f) ? undefined : { index: false, follow: true }
  };
}

const PAGE_SIZE = 24;

export default async function SongsPage({ searchParams }: { searchParams: Promise<FilterQuery> }) {
  const params = await searchParams;
  const { locale, t } = await getT();
  const view = await getViewMode();
  const f = readFilters(params);
  const pageNum = Math.max(1, Number(params.page) || 1);
  const from = (pageNum - 1) * PAGE_SIZE;

  const supabase = await createClient();
  const [countries, genres, authors] = await Promise.all([
    listCountries(),
    listGenres(),
    listAuthors(supabase)
  ]);

  // `songs_listing` porte le nom de l'auteur, les libellés et le nombre de
  // « j'aime » : le tri se fait donc en base, et non sur la seule page chargée
  let query = supabase
    .from('songs_listing')
    .select('*', { count: 'exact' })
    .eq('status', 'published')
    .eq('visibility', 'public');

  query = applyFilters(query, f);

  const order = sortOrder(f.sort, locale);
  const { data, count } = await query
    // les mises en avant restent en tête quel que soit le tri demandé
    .order('featured_at', { ascending: false, nullsFirst: false })
    .order(order.column, { ascending: order.ascending, nullsFirst: false })
    .order('title', { ascending: true })
    .range(from, from + PAGE_SIZE - 1);

  const rows = (data ?? []) as SongListing[];

  // quelles chansons de cette page le membre a-t-il déjà aimées ?
  const session = await getSessionUser();
  const likedIds = new Set<string>();
  // ses playlists : chargées une fois pour toute la page, pas par chanson
  let playlists: { id: string; name: string }[] | null = null;
  if (session && rows.length > 0) {
    const [mine, pl] = await Promise.all([
      supabase
        .from('song_likes')
        .select('song_id')
        .eq('user_id', session.user.id)
        .in('song_id', rows.map((row) => row.id)),
      supabase
        .from('playlists')
        .select('id, name')
        .eq('owner_id', session.user.id)
        .order('updated_at', { ascending: false })
    ]);
    for (const row of mine.data ?? []) likedIds.add(row.song_id);
    playlists = pl.data ?? [];
  }

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  /** Provenance et genre en étiquettes, chacune filtrant le catalogue. */
  const tagsOf = (row: SongListing): SongTag[] => {
    const list: SongTag[] = [];
    const country = listingCountryLabel(row, locale);
    if (country && row.country) {
      list.push({
        label: country,
        href: href({ ...f, pays: row.country, q: f.q }),
        title: t('filter.byCountry', { value: country })
      });
    }
    if (row.genre_label && row.genre) {
      list.push({
        label: row.genre_label,
        href: href({ ...f, genre: row.genre, q: f.q }),
        title: t('filter.byGenre', { value: row.genre_label })
      });
    }
    return list;
  };

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('songs.catalogue')}</div>
          <h1>{t('songs.title')}</h1>
        </div>
        <Link className="btn primary" href="/nouveau">{t('home.add')}</Link>
      </div>

      <SongFilterBar
        base="/chansons"
        filters={f}
        countries={countries}
        genres={genres}
        authors={authors}
        show={{ auteur: true, tab: true, sort: true }}
        total={total}
        view={view}
      />

      {/* le tri vit dans l'URL : des liens, donc partageables et sans JavaScript */}
      <nav className="sortbar" aria-label={t('sort.label')}>
        <span className="eyebrow">{t('sort.label')}</span>
        {SORTS.map((option) => (
          <Link
            key={option}
            href={href({ ...f, sort: option })}
            className={option === f.sort ? 'active' : ''}
            aria-current={option === f.sort ? 'true' : undefined}
          >
            {t(SORT_LABEL[option])}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="muted">{t('common.noResult')}</p>
      ) : view === 'list' ? (
        <div className="rows">
          <SongRowsHead />
          {rows.map((row) => (
            <SongRow
              key={row.id}
              song={listingToSong(row)}
              tags={tagsOf(row)}
              likes={row.likes_count}
              playlists={playlists}
            />
          ))}
        </div>
      ) : (
        <div className="grid">
          {rows.map((row) => (
            <SongCard
              key={row.id}
              song={listingToSong(row)}
              tags={tagsOf(row)}
              likes={row.likes_count}
              liked={likedIds.has(row.id)}
              canLike={Boolean(session)}
              playlists={playlists}
            />
          ))}
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          {pageNum > 1 ? (
            <Link className="btn sm" href={href(f, pageNum - 1)}>← {t('common.prev')}</Link>
          ) : (
            <button className="btn sm" disabled>← {t('common.prev')}</button>
          )}
          <span className="pos">{t('common.page')} {pageNum} / {pages}</span>
          {pageNum < pages ? (
            <Link className="btn sm" href={href(f, pageNum + 1)}>{t('common.next')} →</Link>
          ) : (
            <button className="btn sm" disabled>{t('common.next')} →</button>
          )}
        </div>
      )}
    </main>
  );
}
