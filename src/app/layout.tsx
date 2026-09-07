import type { Metadata } from 'next';
import Link from 'next/link';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import I18nProvider from '@/components/I18nProvider';
import LangSwitcher from '@/components/LangSwitcher';
import Avatar from '@/components/Avatar';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: {
      default: t('nav.brand'),
      template: `%s | ${t('nav.brand')}`
    },
    description: t('meta.description'),
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000')
  };
}

async function Nav() {
  const session = await getSessionUser();
  const { t } = await getT();
  const isAdmin = session?.profile?.role === 'admin';

  return (
    <nav className="nav">
      <Link href="/" className="brand">🎸 {t('nav.brand')}</Link>
      <div className="links">
        <Link href="/chansons">{t('nav.songs')}</Link>
        {session && <Link href="/nouveau">{t('nav.add')}</Link>}
        {session && <Link href="/me">{t('nav.mySpace')}</Link>}
        {isAdmin && <Link href="/admin">{t('nav.moderation')}</Link>}
      </div>
      <span className="spacer" />
      <LangSwitcher />
      {session ? (
        <div className="row">
          <Link href="/me/profil" className="row" style={{ gap: 6 }}>
            <Avatar
              profile={
                session.profile ?? { id: session.user.id, display_name: session.user.email }
              }
            />
            <span className="muted">
              {session.profile?.display_name || session.profile?.username || session.user.email}
            </span>
          </Link>
          <form action="/auth/deconnexion" method="post">
            <button className="btn sm" type="submit">{t('nav.signOut')}</button>
          </form>
        </div>
      ) : (
        <Link className="btn primary" href="/connexion">{t('nav.signIn')}</Link>
      )}
    </nav>
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getT();

  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale}>
          <Nav />
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
