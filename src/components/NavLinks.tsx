'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
  const pathname = usePathname();
  const t = useT();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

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
