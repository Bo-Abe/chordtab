import Link from 'next/link';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { getViewMode } from '@/lib/view-server';
import { countryLabel, listingCountryLabel } from '@/lib/countries';
import { listCountries } from '@/lib/countries-server';
import { listGenres } from '@/lib/genres-server';
import { parseSort, SORTS, SORT_LABEL, sortOrder, DEFAULT_SORT, type Sort } from '@/lib/sort';
import SongCard, { type SongTag } from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import ViewToggle from '@/components/ViewToggle';
import type { SongListing, SongWithAuthor } from '@/lib/types';

interface Query {
  q?: string;
  page?: string;
  tri?: string;
  genre?: string;
  pays?: string;
}

/** Filtres actifs, déjà nettoyés. */
interface Filters {
  q: string;
  genre: string;
  pays: string;
  sort: Sort;
}

function readFilters(params: Query): Filters {
  return {
    q: (params.q ?? '').trim(),
    // les codes viennent de l'URL : on ne garde que ce qui a la bonne forme,
    // le reste ne doit pas atteindre la requête
    genre: /^[a-z][a-z0-9_-]{1,31}$/.test(params.genre ?? '') ? params.genre! : '',
    pays: /^[a-z][a-z0-9_-]{1,31}$/.test(params.pays ?? '') ? params.pays! : '',
    sort: parseSort(params.tri)
  };
}

function isDefault(f: Filters): boolean {
  return !f.q && !f.genre && !f.pays && f.sort === DEFAULT_SORT;
}

/** Conserve recherche, filtres et tri d'un lien à l'autre. */
function href(f: Filters, page = 1): string {
  const params = new URLSearchParams();
  if (f.q) params.set('q', f.q);
  if (f.genre) params.set('genre', f.genre);
  if (f.pays) params.set('pays', f.pays);
  if (f.sort !== DEFAULT_SORT) params.set('tri', f.sort);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/chansons?${qs}` : '/chansons';
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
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
    alternates: { canonical },
    robots: isDefault(f) ? undefined : { index: false, follow: true }
  };
}

const PAGE_SIZE = 24;

export default async function SongsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const { locale, t } = await getT();
  const view = await getViewMode();
  const f = readFilters(params);
  const pageNum = Math.max(1, Number(params.page) || 1);
  const from = (pageNum - 1) * PAGE_SIZE;

  const supabase = await createClient();
  const [countries, genres] = await Promise.all([listCountries(), listGenres()]);

  // `songs_listing` porte le nom de l'auteur, les libellés et le nombre de
  // « j'aime » : le tri se fait donc en base, et non sur la seule page chargée
  let query = supabase
    .from('songs_listing')
    .select('*', { count: 'exact' })
    .eq('status', 'published')
    .eq('visibility', 'public');

  if (f.q) {
    const term = f.q.replace(/[%,]/g, ' ');
    query = query.or(`title.ilike.%${term}%,artist.ilike.%${term}%,album.ilike.%${term}%`);
  }
  if (f.genre) query = query.eq('genre', f.genre);
  if (f.pays) query = query.eq('country', f.pays);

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
  if (session && rows.length > 0) {
    const { data: mine } = await supabase
      .from('song_likes')
      .select('song_id')
      .eq('user_id', session.user.id)
      .in('song_id', rows.map((row) => row.id));
    for (const row of mine ?? []) likedIds.add(row.song_id);
  }

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  /** La vue est plate ; les composants attendent un auteur imbriqué. */
  const asSong = (row: SongListing): SongWithAuthor => ({
    ...row,
    author: {
      id: row.author_id,
      username: row.author_username,
      display_name: row.author_name
    }
  });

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

      <div className="filter-bar">
        {/* un seul formulaire GET : recherche et filtres partent ensemble, sans JavaScript */}
        <form className="search" role="search">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="var(--fg-mute)" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" />
            <line x1="13.2" y1="13.2" x2="17" y2="17" />
          </svg>
          <input className="input" name="q" defaultValue={f.q} placeholder={t('songs.searchPlaceholder')} aria-label={t('common.search')} />
          {f.sort !== DEFAULT_SORT && <input type="hidden" name="tri" value={f.sort} />}

          <label className="visually-hidden" htmlFor="f-genre">{t('editor.field.genre')}</label>
          <select id="f-genre" name="genre" className="input" defaultValue={f.genre}>
            <option value="">{t('filter.allGenres')}</option>
            {genres.map((g) => (
              <option key={g.code} value={g.code}>{g.label}</option>
            ))}
          </select>

          <label className="visually-hidden" htmlFor="f-pays">{t('editor.field.country')}</label>
          <select id="f-pays" name="pays" className="input" defaultValue={f.pays}>
            <option value="">{t('filter.allCountries')}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{countryLabel(c, locale)}</option>
            ))}
          </select>

          <button className="btn sm" type="submit">{t('filter.apply')}</button>
        </form>

        {!isDefault(f) && (
          <Link className="btn sm" href="/chansons">{t('common.clear')}</Link>
        )}
        <span className="spacer" style={{ flex: 1 }} />
        <span className="count">{t('songs.count', { count: total })}</span>
        <ViewToggle mode={view} />
      </div>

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
            <SongRow key={row.id} song={asSong(row)} tags={tagsOf(row)} likes={row.likes_count} />
          ))}
        </div>
      ) : (
        <div className="grid">
          {rows.map((row) => (
            <SongCard
              key={row.id}
              song={asSong(row)}
              tags={tagsOf(row)}
              likes={row.likes_count}
              liked={likedIds.has(row.id)}
              canLike={Boolean(session)}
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
