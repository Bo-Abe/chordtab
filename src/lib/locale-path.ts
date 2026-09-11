/**
 * Chemins préfixés **et traduits** : `/fr/chansons`, `/en/songs`.
 *
 * Pourquoi l'URL et non plus seulement un cookie : un moteur de recherche ne
 * voit qu'une page par URL. Tant que la langue vivait dans un cookie, la
 * version anglaise n'existait pour personne — même contenu, même adresse, une
 * seule version indexée. Deux préfixes donnent deux URL indexables, reliées
 * par `hreflang`.
 *
 * Pourquoi traduire aussi les segments : `/en/chansons` annonce du français à
 * un lecteur anglophone, et les mots de l'URL sont lus par les moteurs. Un
 * préfixe seul aurait donné deux adresses, mais une seule langue visible.
 *
 * Le cookie n'a pas disparu : il retient le choix du visiteur pour décider où
 * l'envoyer quand il arrive sur une adresse sans préfixe. C'est l'URL qui
 * décide de la langue affichée, jamais l'inverse.
 *
 * ## Deux formes de chemin, à ne pas confondre
 *
 * - **canonique** — le français, tel qu'il est écrit dans le code et tel que
 *   l'arborescence `src/app/[locale]/` le nomme : `/chansons/x/modifier` ;
 * - **public** — ce que voit le visiteur : `/fr/chansons/x/modifier` ou
 *   `/en/songs/x/edit`.
 *
 * Tout ce qui s'adresse au navigateur ou à un moteur (liens, canoniques,
 * `hreflang`, plan du site) utilise la forme publique. Tout ce qui s'adresse à
 * Next (`revalidatePath`, la réécriture du middleware) utilise l'arborescence,
 * donc le français préfixé. Confondre les deux donne des purges silencieuses
 * qui ne purgent rien.
 */

import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from './i18n';

/**
 * En-tête par lequel le middleware transmet le chemin demandé. Un composant
 * serveur ne connaît que ses propres paramètres, pas l'URL complète.
 */
export const PATH_HEADER = 'x-chordtab-path';

/**
 * Correspondance des routes, français canonique ↔ anglais.
 *
 * Des **motifs entiers**, et non un dictionnaire de mots : traduire chaque
 * segment isolément casserait sur les valeurs dynamiques. Un membre nommé
 * `edit` verrait `/en/members/edit` retraduit en `/fr/membres/modifier` — une
 * page qui n'existe pas. Ici `:x` ne marque que les emplacements dynamiques,
 * et leur contenu n'est jamais touché.
 *
 * Les routes identiques dans les deux langues (`/me`, `/admin`, `/playlists`)
 * sont absentes : ce qui ne correspond à aucun motif traverse inchangé. Seuls
 * figurent ici les motifs qui changent, et ceux dont un segment profond change
 * alors que la tête reste identique (`/playlists/:id/recueil`).
 *
 * L'ordre compte : le plus spécifique d'abord, le premier motif qui accroche
 * gagne.
 */
const ROUTES: { fr: string; en: string }[] = [
  { fr: '/chansons/:slug/modifier', en: '/songs/:slug/edit' },
  { fr: '/chansons/:slug', en: '/songs/:slug' },
  { fr: '/chansons', en: '/songs' },
  { fr: '/playlists/:id/recueil', en: '/playlists/:id/songbook' },
  { fr: '/membres/:username', en: '/members/:username' },
  { fr: '/mentions-legales', en: '/legal' },
  { fr: '/nouveau', en: '/new' },
  { fr: '/connexion', en: '/sign-in' },
  { fr: '/me/profil', en: '/me/profile' },
  { fr: '/admin/membres', en: '/admin/members' },
  { fr: '/admin/pays', en: '/admin/countries' }
];

/** Segments d'un chemin, sans les vides. */
function parts(path: string): string[] {
  return path.split('/').filter(Boolean);
}

/** Recolle des segments en chemin normalisé. */
function join(segments: string[]): string {
  return segments.length ? `/${segments.join('/')}` : '/';
}

/**
 * Applique un motif : renvoie le chemin réécrit, ou `null` si le motif ne
 * correspond pas. Le nombre de segments doit coïncider — sans quoi
 * `/chansons` accrocherait `/chansons/:slug`.
 */
function apply(from: string, to: string, path: string): string | null {
  const pattern = parts(from);
  const target = parts(to);
  const actual = parts(path);
  if (pattern.length !== actual.length) return null;

  const captured: Record<string, string> = {};
  for (let i = 0; i < pattern.length; i += 1) {
    const slot = pattern[i];
    if (slot.startsWith(':')) captured[slot] = actual[i];
    else if (slot !== actual[i]) return null;
  }
  return join(target.map((slot) => (slot.startsWith(':') ? captured[slot] : slot)));
}

/** Chemin canonique (français) → chemin public d'une langue. */
export function toLocalised(rest: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return rest;
  for (const route of ROUTES) {
    const hit = apply(route.fr, route[locale], rest);
    if (hit) return hit;
  }
  return rest;
}

/** Chemin public d'une langue → chemin canonique (français). */
export function toCanonical(rest: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) return rest;
  for (const route of ROUTES) {
    const hit = apply(route[locale], route.fr, rest);
    if (hit) return hit;
  }
  return rest;
}

/**
 * Sépare le préfixe de langue du reste du chemin. `rest` reste dans la forme
 * où il a été donné : traduit s'il vient d'une URL, canonique s'il vient du
 * code.
 *
 * `/en/songs/x`  → `{ locale: 'en', rest: '/songs/x' }`
 * `/chansons/x`  → `{ locale: null, rest: '/chansons/x' }`
 *
 * `rest` commence toujours par `/` et ne finit jamais par `/` (sauf la
 * racine) : sans cette normalisation, `/fr` et `/fr/` donneraient deux
 * chemins différents pour la même page.
 */
export function splitLocale(pathname: string): { locale: Locale | null; rest: string } {
  const segments = parts(pathname);
  const head = segments[0];
  const known = isLocale(head);
  const rest = join(known ? segments.slice(1) : segments);
  return { locale: known ? head : null, rest };
}

/**
 * Chemin canonique → URL publique. C'est la fonction qu'utilisent tous les
 * liens, directement ou via `LocaleLink`.
 *
 * Idempotent : un chemin déjà préfixé ressort tel quel, ce qui laisse passer
 * sans dommage un `href` déjà traité.
 *
 * Ce qui n'est pas un chemin interne ressort intact — URL absolue, ancre,
 * `mailto:` — pour ne pas fabriquer `/fr/https://…`.
 */
export function localePath(locale: Locale, path: string): string {
  if (!path.startsWith('/')) return path;
  const [pathname, ...tail] = path.split(/(?=[?#])/);
  const { locale: found, rest } = splitLocale(pathname);
  if (found) return path;
  const localised = toLocalised(rest, locale);
  return `/${locale}${localised === '/' ? '' : localised}` + tail.join('');
}

/**
 * Le même chemin dans l'autre langue — le sélecteur de langue s'en sert.
 *
 * Passage obligé par la forme canonique : `/en/songs` doit redevenir
 * `/chansons` avant de repartir en `/fr/chansons`. Traduire directement d'une
 * langue à l'autre demanderait un motif par paire de langues.
 */
export function switchLocalePath(pathname: string, to: Locale): string {
  const { locale, rest } = splitLocale(pathname);
  const canonical = toCanonical(rest, locale ?? DEFAULT_LOCALE);
  return localePath(to, canonical);
}

/**
 * Toutes les versions linguistiques d'un chemin canonique, pour
 * `alternates.languages`.
 *
 * `x-default` pointe le français : c'est la langue de la source et du plus
 * gros du catalogue. Sans lui, un moteur choisit lui-même la version à servir
 * à un visiteur dont la langue ne figure pas dans la liste.
 */
export function languageAlternates(rest: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const locale of LOCALES) out[locale] = localePath(locale, rest);
  out['x-default'] = localePath(DEFAULT_LOCALE, rest);
  return out;
}

/**
 * Les deux versions d'un chemin **dans l'arborescence**, pour
 * `revalidatePath`.
 *
 * Volontairement non traduites : Next ne connaît que ses fichiers, et ses
 * fichiers sont en français. Purger `/en/songs` ne purgerait rien du tout — et
 * en silence, puisque `revalidatePath` ne se plaint pas d'un chemin inconnu.
 */
export function bothLocales(rest: string): string[] {
  return LOCALES.map((locale) => `/${locale}${rest === '/' ? '' : rest}`);
}

/**
 * URL de connexion qui ramène à `path` une fois la session ouverte.
 *
 * Les deux chemins sont publics : sans cela, le retour passerait par la
 * redirection du middleware, qui choisirait la langue d'après le cookie — un
 * visiteur arrivé sur un lien anglais se retrouverait en français.
 */
export function signInPath(locale: Locale, path: string): string {
  return `${localePath(locale, '/connexion')}?next=${encodeURIComponent(localePath(locale, path))}`;
}
