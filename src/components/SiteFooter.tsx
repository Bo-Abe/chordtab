import Link from '@/components/LocaleLink';
import { getT } from '@/lib/i18n-server';
import { getSessionUser } from '@/lib/supabase/server';
import BrandMark from './BrandMark';

/** Pied de page : rappel de la marque, trois colonnes de liens, mentions. */
export default async function SiteFooter() {
  const { t } = await getT();
  const session = await getSessionUser();
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand">
            <BrandMark label={t('nav.brand')} />
          </span>
          <p className="muted">{t('footer.tagline')}</p>
        </div>

        <nav className="footer-col" aria-labelledby="f-explore">
          <div className="eyebrow" id="f-explore">{t('footer.explore')}</div>
          <Link href="/chansons">{t('nav.songs')}</Link>
          <Link href="/nouveau">{t('home.add')}</Link>
        </nav>

        <nav className="footer-col" aria-labelledby="f-community">
          <div className="eyebrow" id="f-community">{t('footer.community')}</div>
          {session ? (
            <>
              <Link href="/me">{t('nav.mySpace')}</Link>
              <Link href="/me/profil">{t('profile.title')}</Link>
            </>
          ) : (
            <Link href="/connexion">{t('nav.signIn')}</Link>
          )}
        </nav>

        <nav className="footer-col" aria-labelledby="f-about">
          <div className="eyebrow" id="f-about">{t('footer.about')}</div>
          <Link href="/mentions-legales">{t('legal.metaTitle')}</Link>
          <Link href="/mentions-legales">{t('footer.report')}</Link>
          <Link href="/sitemap.xml">{t('footer.sitemap')}</Link>
        </nav>
      </div>

      <div className="footer-bar">
        <span>© {year} {t('nav.brand')}</span>
        <span className="muted">{t('footer.rights')}</span>
      </div>
    </footer>
  );
}
