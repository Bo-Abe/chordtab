import Link from '@/components/LocaleLink';
import { notFound, redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { localePath, signInPath } from '@/lib/locale-path';
import SongEditor from '@/components/SongEditor';
import { listCountries } from '@/lib/countries-server';
import { listGenres } from '@/lib/genres-server';
import type { Song } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('editor.editMetaTitle') };
}

export default async function EditSongPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, `/chansons/${slug}/modifier`));

  const supabase = await createClient();
  const { data } = await supabase.from('songs').select('*').eq('slug', slug).maybeSingle();
  const song = data as Song | null;
  if (!song) notFound();

  const [countries, genres] = await Promise.all([listCountries(), listGenres()]);
  const isOwner = song.author_id === session.user.id;
  const isAdmin = session.profile?.role === 'admin';
  if (!isOwner && !isAdmin) redirect(localePath(locale, `/chansons/${slug}`));

  return (
    <main className="container wide">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('editor.editTitle', { title: song.title })}</h1>
        <Link className="btn" href={`/chansons/${song.slug}`}>← {t('common.back')}</Link>
      </div>

      {song.review_note && (
        <div className="card" style={{ margin: '12px 0' }}>
          <strong>{t('song.moderatorNote')} :</strong> {song.review_note}
        </div>
      )}

      <SongEditor song={song} countries={countries} genres={genres} />
    </main>
  );
}
