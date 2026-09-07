import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

/**
 * Les espaces privés et les routes d'authentification n'ont rien à faire dans
 * l'index. Les pages de chanson non publiées portent déjà un `noindex` dans
 * leurs métadonnées, mais elles ne sont pas listées ici : leurs URL ne sont
 * pas devinables et les bloquer révélerait leur existence.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/me', '/me/', '/admin', '/admin/', '/nouveau', '/auth/', '/connexion']
      }
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base
  };
}
