import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';
import { LOCALES } from '@/lib/i18n';
import { languageAlternates, localePath } from '@/lib/locale-path';
import { absolute } from '@/lib/seo';

export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/** Une page, déclinée dans toutes les langues, chacune pointant les autres. */
function localised(
  rest: string,
  meta: Omit<Entry, 'url' | 'alternates'>
): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    Object.entries(languageAlternates(rest)).map(([key, path]) => [key, absolute(path)])
  );
  return LOCALES.map((locale) => ({
    url: absolute(localePath(locale, rest)),
    ...meta,
    // chaque entrée déclare ses équivalents : c'est ce qui relie les deux
    // arbres aux yeux d'un moteur, et ce que `hreflang` dit déjà dans le HTML
    alternates: { languages }
  }));
}

/**
 * Le plan du site : ce qu'un moteur a le droit de voir, et rien d'autre.
 *
 * Tout passe par le client Supabase du visiteur, donc par RLS : un brouillon
 * ou une playlist privée ne peut pas se glisser ici par erreur. Les filtres
 * `status` / `is_public` écrits en clair sont une seconde barrière, et surtout
 * une déclaration d'intention lisible.
 *
 * **Les pages membres n'y figurent pas.** Elles restent lisibles et indexables
 * par un moteur qui les trouve en suivant un lien ; on ne va simplement pas
 * lui livrer la liste des comptes. Un plan du site est un fichier public :
 * l'y mettre revient à publier l'annuaire des membres, et ces pages n'ont
 * aucune valeur de recherche propre.
 *
 * Chaque page apparaît une fois par langue. C'est le fond de l'affaire : tant
 * que la langue vivait dans un cookie, il n'y avait qu'une URL par page et la
 * version anglaise n'existait pour personne.
 *
 * Les URL passent par `absolute()`, donc par `siteUrl()`, qui rabote la barre
 * finale : sans ça une variable `https://exemple.fr/` produirait
 * `https://exemple.fr//fr/chansons` — deux URL pour une page, le genre de
 * doublon qu'un moteur pénalise.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const now = new Date();

  const [{ data: songs }, { data: playlists }] = await Promise.all([
    supabase
      .from('songs')
      .select('slug, updated_at')
      .eq('status', 'published')
      .eq('visibility', 'public')
      .order('published_at', { ascending: false })
      .limit(5000),
    // une playlist publique mais vide n'a rien à montrer : hors du plan
    supabase
      .from('playlists_listing')
      .select('id, updated_at, items_count')
      .eq('is_public', true)
      .gt('items_count', 0)
      .order('updated_at', { ascending: false })
      .limit(1000)
  ]);

  return [
    ...localised('/', { lastModified: now, changeFrequency: 'daily', priority: 1 }),
    ...localised('/chansons', { lastModified: now, changeFrequency: 'daily', priority: 0.8 }),
    ...localised('/playlists', { lastModified: now, changeFrequency: 'daily', priority: 0.7 }),
    ...localised('/mentions-legales', {
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.2
    }),
    ...(songs ?? []).flatMap((s) =>
      localised(`/chansons/${s.slug}`, {
        lastModified: new Date(s.updated_at),
        changeFrequency: 'weekly',
        priority: 0.6
      })
    ),
    ...(playlists ?? []).flatMap((p) =>
      localised(`/playlists/${p.id}`, {
        lastModified: new Date(p.updated_at),
        changeFrequency: 'weekly',
        priority: 0.4
      })
    )
  ];
}
