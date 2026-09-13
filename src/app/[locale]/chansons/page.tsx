import Link from '@/components/LocaleLink';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { alternatesFor, getT } from '@/lib/i18n-server';
import { plural } from '@/lib/i18n';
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
  tab?: string;
  auteur?: string;
}

/** Filtres actifs, déjà nettoyés. */
interface Filters {
  q: string;
  genre: string;
  pays: string;
  /** ne garder que les chansons réellement transcrites */
  tab: boolean;
  /** nom d'utilisateur du déposant */
  auteur: string;
  sort: Sort;
}

/** `username` est un slug : lettres minuscules, chiffres et traits d'union. */
const USERNAME_RE = /^[a-z0-9][a-z0-9-]{0,38}$/;

function readFilters(params: Query): Filters {
  return {
    q: (params.q ?? '').trim(),
    // les codes viennent de l'URL : on ne garde que ce qui a la bonne forme,
    // le reste ne doit pas atteindre la requête
    genre: /^[a-z][a-z0-9_-]{1,31}$/.test(params.genre ?? '') ? params.genre! : '',
    pays: /^[a-z][a-z0-9_-]{1,31}$/.test(params.pays ?? '') ? params.pays! : '',
    tab: params.tab === '1',
    auteur: USERNAME_RE.test(params.auteur ?? '') ? params.auteur! : '',
    sort: parseSort(params.tri)
  };
}

function isDefault(f: Filters): boolean {
  return !f.q && !f.genre && !f.pays && !f.tab && !f.auteur && f.sort === DEFAULT_SORT;
}

/** Conserve recherche, filtres et tri d'un lien à l'autre. */
function href(f: Filters, page = 1): string {
  const params = new URLSearchParams();
  if (f.q) params.set('q', f.q);
  if (f.genre) params.set('genre', f.genre);
  if (f.pays) params.set('pays', f.pays);
  if (f.tab) params.set('tab', '1');
  if (f.auteur) params.set('auteur', f.auteur);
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
    // le chemin réel porte les `hreflang`, la canonique pointe la liste nue
    alternates: await alternatesFor('/chansons', canonical),
    robots: isDefault(f) ? undefined : { index: false, follow: true }
  };
}

const PAGE_SIZE = 24;

/**
 * Combien de chansons on parcourt pour dresser la liste des déposants.
 *
 * PostgREST ne sait pas faire de `select distinct`, et créer une vue pour ça
 * imposerait une migration de plus. Une seule colonne sur au plus mille
 * lignes reste bon marché, et le menu déroulant d'un filtre n'a de sens que
 * tant qu'il est court : au-delà, c'est une recherche qu'il faudra, pas une
 * liste.
 */
const AUTHORS_SCAN = 1000;

type Client = Awaited<ReturnType<typeof createClient>>;

/** Déposants ayant au moins une chanson publique, dédoublonnés et triés. */
async function listAuthors(supabase: Client): Promise<{ username: string; name: string }[]> {
  const { data } = await supabase
    .from('songs_listing')
    .select('author_username, author_name')
    .eq('status', 'published')
    .eq('visibility', 'public')
    .limit(AUTHORS_SCAN);

  const byUsername = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.author_username) {
      byUsername.set(row.author_username, row.author_name || row.author_username);
    }
  }
  return [...byUsername.entries()]
    .map(([username, name]) => ({ username, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

export default async function SongsPage({ searchParams }: { searchParams: Promise<Query> }) {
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

  if (f.q) {
    const term = f.q.replace(/[%,]/g, ' ');
    query = query.or(`title.ilike.%${term}%,artist.ilike.%${term}%,album.ilike.%${term}%`);
  }
  if (f.genre) query = query.eq('genre', f.genre);
  if (f.pays) query = query.eq('country', f.pays);
  // `has_tab` est une colonne générée : le filtre porte sur la base, pas sur
  // une relecture du contenu page par page
  if (f.tab) query = query.eq('has_tab', true);
  if (f.auteur) query = query.eq('author_username', f.auteur);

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

          <label className="visually-hidden" htmlFor="f-auteur">{t('rows.by')}</label>
          <select id="f-auteur" name="auteur" className="input" defaultValue={f.auteur}>
            <option value="">{t('filter.allAuthors')}</option>
            {authors.map((a) => (
              <option key={a.username} value={a.username}>{a.name}</option>
            ))}
          </select>

          <label className="check tab-filter">
            <input type="checkbox" name="tab" value="1" defaultChecked={f.tab} />
            <span>{t('filter.withTab')}</span>
          </label>

          <button className="btn sm" type="submit">{t('filter.apply')}</button>
        </form>

        {!isDefault(f) && (
          <Link className="btn sm" href="/chansons">{t('common.clear')}</Link>
        )}
        <span className="spacer" style={{ flex: 1 }} />
        {/* « 1 résultats » se lisait sur toute recherche précise, et la loupe
            de la barre du haut y mène désormais bien plus souvent */}
        <span className="count">
          {plural(t, total, 'songs.count', 'songs.countMany')}
        </span>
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
            <SongRow
              key={row.id}
              song={asSong(row)}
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
              song={asSong(row)}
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
