import { alternatesFor, getT } from '@/lib/i18n-server';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('legal.metaTitle'), alternates: await alternatesFor('/mentions-legales') };
}

export default async function LegalPage() {
  const { t } = await getT();

  return (
    <main className="container" style={{ maxWidth: 720 }}>
      <h1>{t('legal.title')}</h1>

      <h2>{t('legal.h.members')}</h2>
      <p className="muted">{t('legal.p.members')}</p>

      <h2>{t('legal.h.lyrics')}</h2>
      <p className="muted">{t('legal.p.lyrics')}</p>

      <h2>{t('legal.h.takedown')}</h2>
      <p className="muted">{t('legal.p.takedown')}</p>

      <h2>{t('legal.h.privacy')}</h2>
      <p className="muted">{t('legal.p.privacy')}</p>
    </main>
  );
}
