import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import SongCard from '@/components/SongCard';
import type { SongWithAuthor } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('songs.title') };
}

const PAGE_SIZE = 24;

export default async function SongsPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q = '', page = '1' } = await searchParams;
  const { t } = await getT();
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

  return (
    <main className="container">
      <h1>{t('songs.title')}</h1>

      <form className="row" style={{ margin: '12px 0 20px' }}>
        <input
          className="input"
          name="q"
          defaultValue={q}
          placeholder={t('songs.searchPlaceholder')}
          style={{ maxWidth: 340 }}
        />
        <button className="btn primary" type="submit">{t('common.search')}</button>
        {q && <Link className="btn" href="/chansons">{t('common.clear')}</Link>}
      </form>

      {data?.length ? (
        <>
          <div className="grid">
            {(data as SongWithAuthor[]).map((s) => (
              <SongCard key={s.id} song={s} />
            ))}
          </div>
          {pages > 1 && (
            <div className="row" style={{ marginTop: 20, justifyContent: 'center' }}>
              {pageNum > 1 && (
                <Link className="btn" href={`/chansons?q=${encodeURIComponent(q)}&page=${pageNum - 1}`}>
                  ← {t('common.prev')}
                </Link>
              )}
              <span className="muted">{t('common.page')} {pageNum} / {pages}</span>
              {pageNum < pages && (
                <Link className="btn" href={`/chansons?q=${encodeURIComponent(q)}&page=${pageNum + 1}`}>
                  {t('common.next')} →
                </Link>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="muted">{t('common.noResult')}</p>
      )}
    </main>
  );
}
