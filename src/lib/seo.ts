/**
 * Aides SEO : URL absolues et données structurées JSON-LD.
 *
 * Le JSON-LD est sérialisé côté serveur puis injecté dans un
 * `<script type="application/ld+json">`. Toutes les valeurs viennent de la
 * base ou du dictionnaire, jamais d'une entrée de visiteur non filtrée.
 */

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

/** URL absolue à partir d'un chemin interne. */
export function absolute(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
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
  locale: string;
}

/** Le site lui-même, plus l'action de recherche interne. */
export function websiteLd({ name, description, locale }: SiteLd) {
  const base = siteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${base}/#site`,
    url: base,
    name,
    description,
    inLanguage: locale,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${base}/chansons?q={search_term_string}` },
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
  locale: string;
}

/**
 * Une chanson : `MusicComposition` décrit l'œuvre, et la page qui la porte
 * reste un `WebPage` relié au site.
 */
export function songLd(song: SongLd) {
  const base = siteUrl();
  const url = `${base}/chansons/${song.slug}`;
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
            url: `${base}/membres/${song.author.username}`
          }
        }
      : {}),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url, isPartOf: { '@id': `${base}/#site` } }
  };
}

/** Fil d'Ariane : Accueil › Chansons › Titre. */
export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: step.name,
      item: absolute(step.path)
    }))
  };
}
