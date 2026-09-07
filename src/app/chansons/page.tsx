import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { getViewMode } from '@/lib/view-server';
import SongCard from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import ViewToggle from '@/components/ViewToggle';
import type { SongWithAuthor } from '@/lib/types';

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q = '', page = '1' } = await searchParams;
  const { t } = await getT();
  const num = Math.max(1, Number(page) || 1);
  // une recherche ne doit pas créer autant d'URL indexables que de requêtes
  const canonical = q.trim() ? '/chansons' : num > 1 ? `/chansons?page=${num}` : '/chansons';
  return {
    title: t('songs.title'),
    alternates: { canonical },
    robots: q.trim() ? { index: false, follow: true } : undefined
  };
}

const PAGE_SIZE = 24;

export default async function SongsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q = '', page = '1' } = await searchParams;
  const { t } = await getT();
  const view = await getViewMode();
  const pageNum = Math.max(1, Number(page) || 1);
  const from = (pageNum - 1) * PAGE_SIZE;

  const supabase = await createClient();
  let query = supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)', { count: 'exact' })
    .eq('status', 'published')
    .eq('visibility', 'public');

  if (q.trim()) {
    const term = q.trim().replace(/[%,]/g, ' ');
    query = query.or(`title.ilike.%${term}%,artist.ilike.%${term}%,album.ilike.%${term}%`);
  }

  const { data, count } = await query
    .order('published_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const songs = (data ?? []) as SongWithAuthor[];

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
        </form>
        {q && <Link className="btn sm" href="/chansons">{t('common.clear')}</Link>}
        <span className="spacer" style={{ flex: 1 }} />
        <span className="count">{t('songs.count', { count: total })}</span>
        <ViewToggle mode={view} />
      </div>

      {songs.length === 0 ? (
        <p className="muted">{t('common.noResult')}</p>
      ) : view === 'list' ? (
        <div className="rows">
          <SongRowsHead />
          {songs.map((s) => (
            <SongRow key={s.id} song={s} />
          ))}
        </div>
      ) : (
        <div className="grid">
          {songs.map((s) => (
            <SongCard key={s.id} song={s} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          {pageNum > 1 ? (
            <Link className="btn sm" href={`/chansons?q=${encodeURIComponent(q)}&page=${pageNum - 1}`}>
              ← {t('common.prev')}
            </Link>
          ) : (
            <button className="btn sm" disabled>← {t('common.prev')}</button>
          )}
          <span className="pos">{t('common.page')} {pageNum} / {pages}</span>
          {pageNum < pages ? (
            <Link className="btn sm" href={`/chansons?q=${encodeURIComponent(q)}&page=${pageNum + 1}`}>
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
