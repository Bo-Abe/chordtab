'use client';

import Link from '@/components/LocaleLink';
import { usePathname } from 'next/navigation';
import { splitLocale, toCanonical } from '@/lib/locale-path';
import { useT } from './I18nProvider';

interface Item {
  href: string;
  key: 'nav.songs' | 'nav.playlists' | 'nav.add' | 'nav.mySpace' | 'nav.moderation';
}

/**
 * Liens de navigation avec état actif. Le chemin n'existe que côté client,
 * d'où ce composant : le reste de la barre reste rendu sur le serveur.
 */
export default function NavLinks({ items }: { items: Item[] }) {
  // le chemin est public (`/en/songs`), les `href` sont canoniques
  // (`/chansons`) : on ramène le premier à la forme du second, sinon aucun lien
  // ne serait jamais actif en anglais
  const { locale: urlLocale, rest: publicRest } = splitLocale(usePathname());
  const rest = toCanonical(publicRest, urlLocale ?? 'fr');
  const t = useT();

  const isActive = (href: string) =>
    href === '/' ? rest === '/' : rest === href || rest.startsWith(`${href}/`);

  return (
    <div className="links">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={isActive(item.href) ? 'active' : undefined}
          aria-current={isActive(item.href) ? 'page' : undefined}
        >
          {t(item.key)}
        </Link>
      ))}
    </div>
  );
}
