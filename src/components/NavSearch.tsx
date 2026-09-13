import { getT } from '@/lib/i18n-server';
import { localePath } from '@/lib/locale-path';

/**
 * Recherche rapide de la barre de navigation.
 *
 * Un simple formulaire GET vers le catalogue, sans JavaScript : le champ
 * s'appelle `q`, comme celui de `/chansons`, donc les deux écrans partagent la
 * même route et le même analyseur de paramètres. Ouvrir une seconde recherche
 * aurait donné deux syntaxes à tenir d'accord, dont une seule est testée.
 *
 * **La loupe est le bouton d'envoi**, pas une décoration posée dans le champ.
 * C'est ce qui permet de la garder seule sur les écrans étroits, où le champ
 * disparaît : elle soumet alors un `q` vide, c'est-à-dire le catalogue complet,
 * où la recherche s'affiche en pleine largeur avec ses filtres. Un lien vers
 * `/chansons` aurait fait la même chose, mais aurait cessé de fonctionner le
 * jour où le champ serait redevenu visible.
 */
export default async function NavSearch() {
  const { locale, t } = await getT();

  return (
    <form className="nav-search" role="search" action={localePath(locale, '/chansons')}>
      <button className="nav-search-go" type="submit" aria-label={t('common.search')}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="5.5" />
          <line x1="13.2" y1="13.2" x2="17" y2="17" />
        </svg>
      </button>
      <input
        className="input"
        type="search"
        name="q"
        placeholder={t('common.search')}
        aria-label={t('common.search')}
      />
    </form>
  );
}
