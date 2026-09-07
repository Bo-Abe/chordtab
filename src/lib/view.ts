/**
 * Mode d'affichage des listes de chansons : rangées tabulaires ou cartes.
 *
 * Une seule préférence pour tout le site — catalogue, mon espace, modération —
 * gardée dans le cookie `ap.view` et lue côté serveur, comme la langue et le
 * thème : le bon mode est rendu dès la première réponse.
 */

export const VIEW_MODES = ['list', 'cards'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export const DEFAULT_VIEW: ViewMode = 'list';
export const VIEW_COOKIE = 'ap.view';

export function isViewMode(value: unknown): value is ViewMode {
  return typeof value === 'string' && (VIEW_MODES as readonly string[]).includes(value);
}
