import type { createClient } from './supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Combien de chansons on parcourt pour dresser la liste des déposants.
 *
 * PostgREST ne sait pas faire de `select distinct`, et créer une vue pour ça
 * imposerait une migration de plus. Une seule colonne sur au plus mille lignes
 * reste bon marché, et le menu déroulant d'un filtre n'a de sens que tant
 * qu'il est court : au-delà, c'est une recherche qu'il faudra, pas une liste.
 */
const AUTHORS_SCAN = 1000;

/**
 * Déposants ayant au moins une chanson visible, dédoublonnés et triés.
 *
 * `publicOnly` distingue les deux usages. Le catalogue ne propose que les
 * déposants d'un morceau publié et public — proposer un nom qui ne ramène
 * rien serait une impasse. La modération, elle, filtre sur la file d'attente :
 * la restriction y cacherait précisément les gens qu'on doit voir, ceux dont
 * rien n'est encore publié. Ce que chacun a le droit de lire reste décidé par
 * la policy `songs_select`, pas ici : la vue est en `security_invoker`.
 */
export async function listAuthors(
  supabase: Client,
  { publicOnly = true }: { publicOnly?: boolean } = {}
): Promise<{ username: string; name: string }[]> {
  let query = supabase.from('songs_listing').select('author_username, author_name');
  if (publicOnly) {
    query = query.eq('status', 'published').eq('visibility', 'public');
  }
  const { data } = await query.limit(AUTHORS_SCAN);

  const byUsername = new Map<string, string>();
  for (const row of data ?? []) {
    if (row.author_username) {
      byUsername.set(row.author_username, row.author_name || row.author_username);
    }
  }
  return [...byUsername.entries()]
    .map(([username, name]) => ({ username, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}
