import Link from '@/components/LocaleLink';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { getViewMode } from '@/lib/view-server';
import { jsonLd, websiteLd } from '@/lib/seo';
import { alternatesFor } from '@/lib/i18n-server';
import SongCard from '@/components/SongCard';
import SongRow, { SongRowsHead } from '@/components/SongRow';
import SongCover from '@/components/SongCover';
import ViewToggle from '@/components/ViewToggle';
import HeroBanner from '@/components/HeroBanner';
import type { SongWithAuthor } from '@/lib/types';

// La langue et le thème viennent de cookies : le rendu est dynamique.
export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getT();
  return {
    alternates: await alternatesFor('/'),
    description: t('meta.description')
  };
}

export default async function HomePage() {
  const { locale, t } = await getT();
  const view = await getViewMode();
  const supabase = await createClient();

  const { data, count } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)', { count: 'exact' })
    .eq('status', 'published')
    .eq('visibility', 'public')
    // les mises en avant d'abord, puis les dernières publications
    .order('featured_at', { ascending: false, nullsFirst: false })
    .order('published_at', { ascending: false })
    .limit(13);

  const all = (data ?? []) as SongWithAuthor[];
  const [featured, ...rest] = all;

  return (
    <main className="container">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            websiteLd({ name: t('nav.brand'), description: t('meta.description'), locale })
          )
        }}
      />
      <section className="masthead">
        <div>
          <div className="eyebrow">{t('meta.tagline')}</div>
          <h1>{t('home.title')}</h1>
        </div>
        <div>
          <div className="lede-stack">
            <p className="lede hook">
              {/* la guitare est décorative : la lire à voix haute n'ajoute rien */}
              <span aria-hidden="true">🎸</span> <strong>{t('home.hook')}</strong>
            </p>
            <p className="lede">{t('home.intro')}</p>
            <p className="lede">{t('home.intro2')}</p>
            <p className="lede">
              {t('home.outro')} <strong>{t('home.outroStrong')}</strong>
            </p>
          </div>
          <div className="cta">
            <Link className="btn primary" href="/chansons">{t('home.browse')}</Link>
            <Link className="btn" href="/nouveau">{t('home.add')}</Link>
          </div>
        </div>
        {/* troisième enfant de la grille : il occupe les deux colonnes, et sur
            mobile un `order` le remonte juste sous le titre — sinon il se
            retrouvait après toute l'accroche, hors de l'écran */}
        <HeroBanner />
      </section>

      {!featured ? (
        <p className="muted" style={{ marginTop: 32 }}>{t('home.empty')}</p>
      ) : (
        <div className="home-body">
          <div>
            <div className="section-head">
              <h2>{t('home.featured')}</h2>
              <Link className="muted" href="/chansons" style={{ fontSize: 13 }}>
                {t('home.viewAll')} →
              </Link>
            </div>

            <Link className="featured" href={`/chansons/${featured.slug}`}>
              <SongCover song={featured} size="thumb" />
              <div>
                <div className="t">{featured.title}</div>
                {featured.artist && <div className="a">{featured.artist}</div>}
                <div className="tags">
                  {featured.song_key && <span className="badge">{t('badge.key', { value: featured.song_key })}</span>}
                  {featured.capo > 0 && <span className="badge">{t('badge.capo', { value: featured.capo })}</span>}
                  {featured.video_url && (
                    <span className="badge" style={{ color: 'var(--accent)', borderColor: 'var(--accent-rule)' }}>
                      {t('badge.video')}
                    </span>
                  )}
                  {featured.author && (
                    <span className="muted" style={{ fontSize: 12.5 }}>
                      {t('common.by')} {featured.author.display_name || featured.author.username}
                    </span>
                  )}
                </div>
              </div>
            </Link>

            {rest.length > 0 && (
              <>
                <div className="section-head" style={{ marginTop: 40 }}>
                  <h2>{t('home.latest')}</h2>
                  <div className="row">
                    <span className="count">{t('home.songCount', { count: count ?? all.length })}</span>
                    <ViewToggle mode={view} />
                  </div>
                </div>

                {view === 'list' ? (
                  <div className="rows">
                    <SongRowsHead />
                    {rest.map((s) => (
                      <SongRow key={s.id} song={s} />
                    ))}
                  </div>
                ) : (
                  <div className="grid">
                    {rest.map((s) => (
                      <SongCard key={s.id} song={s} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="home-aside">
            <div>
              <h2 className="eyebrow" style={{ marginBottom: 14 }}>{t('home.howItWorks')}</h2>
              <ol className="steps">
                <li><span className="n">01</span><span className="d">{t('home.step1')}</span></li>
                <li><span className="n">02</span><span className="d">{t('home.step2')}</span></li>
                <li><span className="n">03</span><span className="d">{t('home.step3')}</span></li>
              </ol>
            </div>

            <hr className="hairline" />

            <div>
              <h2 className="eyebrow" style={{ marginBottom: 12 }}>{t('home.topKeys')}</h2>
              <div className="row" style={{ gap: 6 }}>
                {['G', 'C', 'Am', 'D', 'Em', 'A'].map((k) => (
                  <Link key={k} className="badge" href={`/chansons?q=${encodeURIComponent(k)}`}>{k}</Link>
                ))}
              </div>
            </div>

            <hr className="hairline" />

            <div>
              <h2 className="eyebrow" style={{ marginBottom: 10 }}>{t('home.rights')}</h2>
              <p className="muted" style={{ margin: '0 0 10px', fontSize: 13 }}>{t('home.rightsText')}</p>
              <Link href="/mentions-legales" style={{ fontSize: 13, color: 'var(--accent)' }}>
                {t('home.legalLink')} →
              </Link>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
