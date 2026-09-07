import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import SongCard from '@/components/SongCard';
import type { SongWithAuthor } from '@/lib/types';

// La langue vient d'un cookie : le rendu est dynamique, pas de revalidation ISR.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: songs } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)')
    .eq('status', 'published')
    .eq('visibility', 'public')
    .order('published_at', { ascending: false })
    .limit(12);

  return (
    <main className="container">
      <section className="card stack" style={{ marginBottom: 28 }}>
        <h1>{t('home.title')}</h1>
        <p className="muted" style={{ maxWidth: 620 }}>{t('home.intro')}</p>
        <div className="row">
          <Link className="btn primary" href="/chansons">{t('home.browse')}</Link>
          <Link className="btn" href="/nouveau">{t('home.add')}</Link>
        </div>
      </section>

      <h2>{t('home.latest')}</h2>
      {songs?.length ? (
        <div className="grid">
          {(songs as SongWithAuthor[]).map((s) => (
            <SongCard key={s.id} song={s} />
          ))}
        </div>
      ) : (
        <p className="muted">{t('home.empty')}</p>
      )}
    </main>
  );
}
