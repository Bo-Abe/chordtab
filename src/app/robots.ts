import type { MetadataRoute } from 'next';
import { LOCALES } from '@/lib/i18n';
import { localePath } from '@/lib/locale-path';
import { siteUrl } from '@/lib/seo';

/** Espaces privés, en chemins canoniques : la traduction vient ensuite. */
const PRIVATE = ['/me', '/admin', '/nouveau', '/connexion'];

/**
 * Les espaces privés et les routes d'authentification n'ont rien à faire dans
 * l'index. Les pages de chanson non publiées portent déjà un `noindex` dans
 * leurs métadonnées, mais elles ne sont pas listées ici : leurs URL ne sont
 * pas devinables et les bloquer révélerait leur existence.
 *
 * Chaque chemin privé est décliné dans les deux langues **et traduit** : `/me`
 * n'existe plus, il y a `/fr/connexion` et `/en/sign-in`. Oublier une langue,
 * ou oublier de traduire, laisserait la moitié des espaces privés ouverts à
 * l'indexation — sans que rien ne le signale.
 *
 * `/auth/` reste seul, sans préfixe : c'est une route neutre, hors arbre
 * linguistique.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  const disallow = [
    '/auth/',
    // la forme avec barre finale couvre l'arborescence sous le chemin
    ...LOCALES.flatMap((l) => PRIVATE.flatMap((p) => [localePath(l, p), `${localePath(l, p)}/`]))
  ];

  return {
    rules: [{ userAgent: '*', allow: '/', disallow }],
    sitemap: `${base}/sitemap.xml`,
    host: base
  };
}
