import Link from '@/components/LocaleLink';
import { getT } from '@/lib/i18n-server';

export default async function NotFound() {
  const { t } = await getT();

  return (
    <main className="container">
      <h1>{t('notfound.title')}</h1>
      <p className="muted">{t('notfound.text')}</p>
      <Link className="btn primary" href="/chansons">{t('notfound.cta')}</Link>
    </main>
  );
}
