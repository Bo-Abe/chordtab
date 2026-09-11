import LoginForm from '@/components/LoginForm';
import { getT } from '@/lib/i18n-server';
import { localePath } from '@/lib/locale-path';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('login.title') };
}

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; erreur?: string }>;
}) {
  const params = await searchParams;
  const { locale, t } = await getT();

  return (
    <main className="container" style={{ maxWidth: 460 }}>
      <h1>{t('login.title')}</h1>
      <p className="muted">{t('login.intro')}</p>
      {params.erreur && <p className="error">{t('common.error')} : {params.erreur}</p>}
      <LoginForm next={params.next ?? localePath(locale, '/me')} />
    </main>
  );
}
