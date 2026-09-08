import Link from 'next/link';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { getViewMode } from '@/lib/view-server';
import { listingCountryLabel } from '@/lib/countries';
import { parseSort, SORTS, SORT_LABEL, sortOrder, DEFAULT_SORT, type Sort } from '@/lib/sort';
import SongCard from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import ViewToggle from '@/components/ViewToggle';
import type { SongListing, SongWithAuthor } from '@/lib/types';

interface Query {
  q?: string;
  page?: string;
  tri?: string;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const { q = '', page = '1', tri } = await searchParams;
  const { t } = await getT();
  const num = Math.max(1, Number(page) || 1);
  const sort = parseSort(tri);
  // une recherche ou un tri ne doit pas créer autant d'URL indexables que de
  // combinaisons : seule la liste par défaut est canonique
  const canonical =
    q.trim() || sort !== DEFAULT_SORT
      ? '/chansons'
      : num > 1
        ? `/chansons?page=${num}`
        : '/chansons';
  return {
    title: t('songs.title'),
    alternates: { canonical },
    robots: q.trim() || sort !== DEFAULT_SORT ? { index: false, follow: true } : undefined
  };
}

const PAGE_SIZE = 24;

/** Conserve la recherche et le tri en changeant de page. */
function href(q: string, sort: Sort, page: number): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (sort !== DEFAULT_SORT) params.set('tri', sort);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/chansons?${qs}` : '/chansons';
}

export default async function SongsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { q = '', page = '1', tri } = await searchParams;
  const { locale, t } = await getT();
  const view = await getViewMode();
  const sort = parseSort(tri);
  const pageNum = Math.max(1, Number(page) || 1);
  const from = (pageNum - 1) * PAGE_SIZE;

  const supabase = await createClient();
  // `songs_listing` porte le nom de l'auteur et le nombre de « j'aime » : le
  // tri se fait donc en base, et non sur la seule page déjà chargée
  let query = supabase
    .from('songs_listing')
    .select('*', { count: 'exact' })
    .eq('status', 'published')
    .eq('visibility', 'public');

  if (q.trim()) {
    const term = q.trim().replace(/[%,]/g, ' ');
    query = query.or(`title.ilike.%${term}%,artist.ilike.%${term}%,album.ilike.%${term}%`);
  }

  const order = sortOrder(sort, locale);
  const { data, count } = await query
    // les mises en avant restent en tête quel que soit le tri demandé
    .order('featured_at', { ascending: false, nullsFirst: false })
    .order(order.column, { ascending: order.ascending, nullsFirst: false })
    .order('title', { ascending: true })
    .range(from, from + PAGE_SIZE - 1);

  // quelles chansons de cette page le membre a-t-il déjà aimées ?
  const session = await getSessionUser();
  const likedIds = new Set<string>();
  if (session && (data ?? []).length > 0) {
    const { data: mine } = await supabase
      .from('song_likes')
      .select('song_id')
      .eq('user_id', session.user.id)
      .in('song_id', (data ?? []).map((row) => row.id));
    for (const row of mine ?? []) likedIds.add(row.song_id);
  }

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = (data ?? []) as SongListing[];

  /** La vue est plate ; les composants attendent un auteur imbriqué. */
  const asSong = (row: SongListing): SongWithAuthor => ({
    ...row,
    author: {
      id: row.author_id,
      username: row.author_username,
      display_name: row.author_name
    }
  });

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
        <form className="search" role="search">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="var(--fg-mute)" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" />
            <line x1="13.2" y1="13.2" x2="17" y2="17" />
          </svg>
          <input className="input" name="q" defaultValue={q} placeholder={t('songs.searchPlaceholder')} aria-label={t('common.search')} />
          {sort !== DEFAULT_SORT && <input type="hidden" name="tri" value={sort} />}
        </form>
        {q && <Link className="btn sm" href={href('', sort, 1)}>{t('common.clear')}</Link>}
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
            href={href(q, option, 1)}
            className={option === sort ? 'active' : ''}
            aria-current={option === sort ? 'true' : undefined}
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
              song={asSong(row)}
              country={listingCountryLabel(row, locale)}
              likes={row.likes_count}
            />
          ))}
        </div>
      ) : (
        <div className="grid">
          {rows.map((row) => (
            <SongCard
              key={row.id}
              song={asSong(row)}
              country={listingCountryLabel(row, locale)}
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
            <Link className="btn sm" href={href(q, sort, pageNum - 1)}>
              ← {t('common.prev')}
            </Link>
          ) : (
            <button className="btn sm" disabled>← {t('common.prev')}</button>
          )}
          <span className="pos">{t('common.page')} {pageNum} / {pages}</span>
          {pageNum < pages ? (
            <Link className="btn sm" href={href(q, sort, pageNum + 1)}>
              {t('common.next')} →
            </Link>
          ) : (
            <button className="btn sm" disabled>{t('common.next')} →</button>
          )}
        </div>
      )}
    </main>
  );
}
