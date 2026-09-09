/**
 * Code technique d'une entrée de liste de référence (provenance, genre).
 * Partagé pour que les deux listes obéissent aux mêmes règles que la
 * contrainte SQL `^[a-z][a-z0-9_-]{1,31}$`.
 */

export const CODE_RE = /^[a-z][a-z0-9_-]{1,31}$/;

/** Code proposé pour un libellé : minuscules, sans accent ni espace. */
export function slugifyCode(label: string): string {
  return label
    .normalize('NFD')
    // diacritiques combinants, échappés : un caractère combinant écrit tel quel
    // se colle au crochet et casse la classe
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}
