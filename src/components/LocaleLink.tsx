'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { localePath } from '@/lib/locale-path';
import { useI18n } from './I18nProvider';

type Props = Omit<ComponentProps<typeof NextLink>, 'href'> & { href: string };

/**
 * `<Link>` qui préfixe la langue courante.
 *
 * Remplace `next/link` partout dans l'application. L'alternative — préfixer à
 * la main chacun des cent cinquante `href` du code — se serait dégradée au
 * premier lien ajouté sans y penser : un seul oubli renvoie le visiteur dans
 * l'autre langue via la redirection du middleware, sans erreur visible.
 *
 * `localePath` est idempotent et laisse passer tel quel ce qui n'est pas un
 * chemin interne (URL absolue, ancre, `mailto:`). Un `href` déjà préfixé ne
 * l'est donc pas deux fois.
 *
 * Composant client, mais utilisable depuis un composant serveur : seul le
 * calcul du préfixe a besoin du contexte, les enfants restent rendus côté
 * serveur et traversent la frontière tels quels.
 */
export default function LocaleLink({ href, ...rest }: Props) {
  const { locale } = useI18n();
  return <NextLink href={localePath(locale, href)} {...rest} />;
}
