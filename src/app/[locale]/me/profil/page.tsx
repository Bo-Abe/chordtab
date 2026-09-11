import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { localePath, signInPath } from '@/lib/locale-path';
import ProfileForm from '@/components/ProfileForm';
import type { Profile } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('profile.title') };
}

export default async function ProfilePage() {
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/me/profil'));
  if (!session.profile) redirect(localePath(locale, '/me'));

  return (
    <main className="container" style={{ maxWidth: 720 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('profile.title')}</h1>
        <Link className="btn" href="/me">← {t('me.title')}</Link>
      </div>
      <p className="muted">{t('profile.intro')}</p>
      <ProfileForm profile={session.profile as Profile} />
    </main>
  );
}
