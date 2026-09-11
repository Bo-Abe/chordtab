import Link from '@/components/LocaleLink';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { alternatesFor, getT } from '@/lib/i18n-server';
import { plural } from '@/lib/i18n';
import { youtubeThumb } from '@/lib/cover';
import type { PlaylistListing } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('playlist.browseTitle'), alternates: await alternatesFor('/playlists') };
}

const PAGE_SIZE = 24;

/**
 * Les playlists publiques.
 *
 * Une seule requête sur `playlists_listing`, qui porte déjà le nombre de
 * morceaux et la vignette. Le filtre `is_public` est doublé : la politique
 * RLS l'impose de toute façon, mais l'écrire ici évite de compter sur elle
 * pour la pagination.
 */
export default async function PlaylistsPage({
  searchParams
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const { t } = await getT();
  const supabase = await createClient();
  const session = await getSessionUser();

  const pageNum = Math.max(1, Number(page) || 1);
  const from = (pageNum - 1) * PAGE_SIZE;

  const { data, count } = await supabase
    .from('playlists_listing')
    .select('*', { count: 'exact' })
    .eq('is_public', true)
    .gt('items_count', 0)
    .order('updated_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const rows = (data ?? []) as PlaylistListing[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('playlist.browseEyebrow')}</div>
          <h1>{t('playlist.browseTitle')}</h1>
        </div>
        {session && (
          <Link className="btn" href="/me?vue=playlists">
            {t('playlist.mine')}
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="muted">{t('playlist.browseEmpty')}</p>
      ) : (
        <div className="grid">
          {rows.map((row) => {
            const thumb = youtubeThumb(row.cover_video_url, 'mq');
            return (
              <article key={row.id} className="card song-card">
                <Link href={`/playlists/${row.id}`} className="card-hit">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="song-cover" src={thumb} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="song-cover empty" aria-hidden="true">♫</span>
                  )}
                  <span className="t">{row.name}</span>
                  <span className="a">
                    {plural(t, row.items_count, 'playlist.track', 'playlist.tracks')}
                  </span>
                </Link>
                {row.description && <span className="meta muted">{row.description}</span>}
                <div className="card-foot">
                  <span className="a">
                    {t('common.by')} {row.owner_name || row.owner_username}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          {pageNum > 1 ? (
            <Link className="btn sm" href={pageNum === 2 ? '/playlists' : `/playlists?page=${pageNum - 1}`}>
              ← {t('common.prev')}
            </Link>
          ) : (
            <button className="btn sm" disabled>← {t('common.prev')}</button>
          )}
          <span className="pos">{t('common.page')} {pageNum} / {pages}</span>
          {pageNum < pages ? (
            <Link className="btn sm" href={`/playlists?page=${pageNum + 1}`}>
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
