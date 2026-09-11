import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { signInPath } from '@/lib/locale-path';
import { listCountries } from '@/lib/countries-server';
import CountryManager from '@/components/CountryManager';

export async function generateMetadata() {
  const { t } = await getT();
  // outillage interne : jamais indexé
  return { title: t('countries.title'), robots: { index: false, follow: false } };
}

export default async function CountriesPage() {
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/admin/pays'));

  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('countries.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

  const countries = await listCountries();

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('admin.title')}</div>
          <h1>{t('countries.title')}</h1>
        </div>
        <Link className="btn" href="/admin">
          {t('import.backToQueue')}
        </Link>
      </div>

      <p className="muted" style={{ maxWidth: 640 }}>
        {t('countries.intro')}
      </p>

      <CountryManager countries={countries} />
    </main>
  );
}
