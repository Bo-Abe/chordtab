import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { youtubeConfigured } from '@/lib/youtube-api';
import YouTubeImport from '@/components/YouTubeImport';

export async function generateMetadata() {
  const { t } = await getT();
  // page d'outillage interne : jamais indexée
  return { title: t('import.title'), robots: { index: false, follow: false } };
}

export default async function ImportPage() {
  const { t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect('/connexion?next=/admin/import');

  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('import.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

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

      <YouTubeImport configured={youtubeConfigured()} />
    </main>
  );
}
