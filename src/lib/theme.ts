/**
 * Thème d'affichage. Trois états : `system` suit le réglage du navigateur,
 * `dark` et `light` le forcent.
 *
 * Le choix vit dans un cookie lisible côté serveur, comme la langue : le
 * `data-theme` est posé pendant le rendu serveur, donc aucun clignotement au
 * premier affichage.
 */

export const THEMES = ['system', 'dark', 'light'] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = 'system';
export const THEME_COOKIE = 'ap.theme';

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** Valeur de l'attribut `data-theme` : absente en mode système. */
export function themeAttr(theme: Theme): 'dark' | 'light' | undefined {
  return theme === 'system' ? undefined : theme;
}
