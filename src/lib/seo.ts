/**
 * Aides SEO : URL absolues et données structurées JSON-LD.
 *
 * Le JSON-LD est sérialisé côté serveur puis injecté dans un
 * `<script type="application/ld+json">`. Toutes les valeurs viennent de la
 * base ou du dictionnaire, jamais d'une entrée de visiteur non filtrée.
 *
 * Toutes les URL produites ici portent le préfixe de langue. Une donnée
 * structurée qui désignerait `/chansons/x` enverrait le moteur sur une
 * redirection, et le `@id` ne correspondrait à aucune page réelle.
 */

import { localePath } from './locale-path';
import type { Locale } from './i18n';

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/** URL absolue à partir d'un chemin interne, tel quel. */
export function absolute(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

/** URL absolue d'un chemin interne, dans une langue donnée. */
export function absoluteIn(locale: Locale, path: string): string {
  return absolute(localePath(locale, path));
}

/**
 * `</script>` dans une valeur fermerait la balise : on échappe les chevrons
 * et les séparateurs de ligne, que JSON.stringify laisse passer tels quels.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

interface SiteLd {
  name: string;
  description: string;
  locale: Locale;
}

/** Le site lui-même, plus l'action de recherche interne. */
export function websiteLd({ name, description, locale }: SiteLd) {
  const base = siteUrl();
  const home = absoluteIn(locale, '/');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    // un `@id` par langue : deux pages distinctes, deux entités distinctes
    '@id': `${home}#site`,
    url: home,
    name,
    description,
    inLanguage: locale,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${absoluteIn(locale, '/chansons')}?q={search_term_string}`
      },
      'query-input': 'required name=search_term_string'
    }
  };
}

interface SongLd {
  title: string;
  artist: string | null;
  album?: string | null;
  year?: number | null;
  slug: string;
  coverUrl: string;
  publishedAt?: string | null;
  updatedAt: string;
  author?: { username: string; display_name: string } | null;
  locale: Locale;
}

/**
 * Une chanson : `MusicComposition` décrit l'œuvre, et la page qui la porte
 * reste un `WebPage` relié au site.
 */
export function songLd(song: SongLd) {
  const locale = song.locale;
  const home = absoluteIn(locale, '/');
  const url = absoluteIn(locale, `/chansons/${song.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'MusicComposition',
    '@id': `${url}#composition`,
    name: song.title,
    url,
    inLanguage: song.locale,
    ...(song.artist ? { composer: { '@type': 'Person', name: song.artist } } : {}),
    ...(song.album ? { includedInMusicAlbum: { '@type': 'MusicAlbum', name: song.album } } : {}),
    ...(song.year ? { datePublished: String(song.year) } : {}),
    image: song.coverUrl,
    dateModified: song.updatedAt,
    ...(song.author
      ? {
          contributor: {
            '@type': 'Person',
            name: song.author.display_name || song.author.username,
            url: absoluteIn(locale, `/membres/${song.author.username}`)
          }
        }
      : {}),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url, isPartOf: { '@id': `${home}#site` } }
  };
}

/** Fil d'Ariane : Accueil › Chansons › Titre. */
export function breadcrumbLd(locale: Locale, trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: step.name,
      item: absoluteIn(locale, step.path)
    }))
  };
}
