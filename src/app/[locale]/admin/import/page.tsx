import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { signInPath } from '@/lib/locale-path';
import { youtubeConfigured } from '@/lib/youtube-api';
import { listGenres } from '@/lib/genres-server';
import { listCountries } from '@/lib/countries-server';
import YouTubeImport from '@/components/YouTubeImport';

export async function generateMetadata() {
  const { t } = await getT();
  // page d'outillage interne : jamais indexée
  return { title: t('import.title'), robots: { index: false, follow: false } };
}

export default async function ImportPage() {
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/admin/import'));

  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('import.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

  // les deux listes de référence servent les champs communs de l'import
  const [genres, countries] = await Promise.all([listGenres(), listCountries()]);

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('admin.title')}</div>
          <h1>{t('import.title')}</h1>
        </div>
        <Link className="btn" href="/admin">
          {t('import.backToQueue')}
        </Link>
      </div>

      <p className="muted" style={{ maxWidth: 640 }}>
        {t('import.intro')}
      </p>

      <YouTubeImport configured={youtubeConfigured()} genres={genres} countries={countries} />
    </main>
  );
}
