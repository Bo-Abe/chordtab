/**
 * Thème d'affichage. Deux thèmes, sombre et clair — c'est tout ce que
 * l'interface propose.
 *
 * Tant que le visiteur n'a rien choisi, aucun `data-theme` n'est posé et le
 * réglage du navigateur décide, via `prefers-color-scheme` en CSS. Dès qu'il
 * choisit, le cookie fige la valeur et le rendu serveur la respecte : pas de
 * clignotement au chargement.
 */

export const THEMES = ['dark', 'light'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = 'ap.theme';

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/**
 * Valeur de l'attribut `data-theme`. `null` — aucun choix enregistré, ou un
 * ancien cookie `system` devenu invalide — laisse la main au navigateur.
 */
export function themeAttr(theme: Theme | null): Theme | undefined {
  return theme ?? undefined;
}
