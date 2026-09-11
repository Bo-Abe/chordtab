import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { Fraunces, Instrument_Serif, JetBrains_Mono, Manrope } from 'next/font/google';
import { getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { siteUrl } from '@/lib/seo';
import { THEME_COOKIE, isTheme, themeAttr, type Theme } from '@/lib/theme';
import I18nProvider from '@/components/I18nProvider';
import LangSwitcher from '@/components/LangSwitcher';
import ThemeSwitcher from '@/components/ThemeSwitcher';
import NavLinks from '@/components/NavLinks';
import BrandMark from '@/components/BrandMark';
import SiteFooter from '@/components/SiteFooter';
import Analytics from '@/components/Analytics';
import Avatar from '@/components/Avatar';
import './globals.css';

const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-serif'
});
/**
 * Police du logo seule. Fraunces est une variable : `SOFT` arrondit les
 * terminaisons et `WONK` autorise les italiques penchées — d'où un mot-symbole
 * chaleureux, là où Instrument Serif reste sec et contrasté pour les titres.
 */
const display = Fraunces({
  subsets: ['latin'],
  axes: ['SOFT', 'WONK', 'opsz'],
  display: 'swap',
  variable: '--font-display'
});
const sans = Manrope({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-mono' });

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getT();
  const base = siteUrl();
  const name = t('nav.brand');

  return {
    title: { default: name, template: `%s | ${name}` },
    description: t('meta.description'),
    metadataBase: new URL(base),
    applicationName: name,
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 }
    },
    openGraph: {
      type: 'website',
      siteName: name,
      title: name,
      description: t('meta.description'),
      locale: locale === 'fr' ? 'fr_FR' : 'en_GB',
      url: base
    },
    twitter: { card: 'summary_large_image', title: name, description: t('meta.description') }
  };
}

/**
 * Thème choisi, lu dans le cookie posé par la bascule. `null` = aucun choix
 * (ou un ancien cookie `system`) : le réglage du navigateur s'applique.
 */
async function getTheme(): Promise<Theme | null> {
  const store = await cookies();
  const value = store.get(THEME_COOKIE)?.value;
  return isTheme(value) ? value : null;
}

async function Nav({ theme }: { theme: Theme | null }) {
  const session = await getSessionUser();
  const { t } = await getT();
  const isAdmin = session?.profile?.role === 'admin';

  const items: { href: string; key: 'nav.songs' | 'nav.playlists' | 'nav.add' | 'nav.mySpace' | 'nav.moderation' }[] = [
    { href: '/chansons', key: 'nav.songs' },
    { href: '/playlists', key: 'nav.playlists' },
    ...(session ? [{ href: '/nouveau', key: 'nav.add' as const }] : []),
    ...(session ? [{ href: '/me', key: 'nav.mySpace' as const }] : []),
    ...(isAdmin ? [{ href: '/admin', key: 'nav.moderation' as const }] : [])
  ];

  return (
    <nav className="nav" aria-label={t('nav.main')}>
      <Link href="/" className="brand" aria-label={t('nav.brand')}>
        <BrandMark label={t('nav.brand')} />
      </Link>

      <NavLinks items={items} />

      <span className="spacer" />

      <div className="nav-chrome">
        <ThemeSwitcher initial={theme} />
        <LangSwitcher />
      </div>

      {session ? (
        <div className="nav-user">
          <Link href="/me/profil" className="who">
            <Avatar
              profile={session.profile ?? { id: session.user.id, display_name: session.user.email }}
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
  const { locale, t } = await getT();
  const theme = await getTheme();

  return (
    <html
      lang={locale}
      data-theme={themeAttr(theme)}
      className={`${display.variable} ${serif.variable} ${sans.variable} ${mono.variable}`}
    >
      <body>
        <I18nProvider locale={locale}>
          <a className="skip-link" href="#contenu">{t('nav.skip')}</a>
          <Nav theme={theme} />
          <div id="contenu" tabIndex={-1}>{children}</div>
          <SiteFooter />
        </I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
