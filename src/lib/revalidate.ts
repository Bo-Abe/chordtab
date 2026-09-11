import { revalidatePath } from 'next/cache';
import { bothLocales } from './locale-path';

/**
 * Purge une page **dans les deux langues**.
 *
 * Depuis que la langue est dans l'URL, `/chansons` n'existe plus : il y a
 * `/fr/chansons` et `/en/chansons`. Une Server Action ne sait pas dans quelle
 * langue naviguent les autres visiteurs — n'en purger qu'une laisserait
 * l'autre périmée, et le bug ne serait visible que pour la moitié du public.
 *
 * Le chemin passé reste écrit sans préfixe : c'est la forme lisible, et elle
 * survivra à l'ajout d'une troisième langue.
 */
export function revalidateBoth(path: string): void {
  for (const localised of bothLocales(path)) revalidatePath(localised);
}
