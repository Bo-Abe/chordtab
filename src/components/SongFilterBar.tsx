import Link from '@/components/LocaleLink';
import { getT } from '@/lib/i18n-server';
import { plural, type MessageKey } from '@/lib/i18n';
import { countryLabel } from '@/lib/countries';
import { DEFAULT_SORT } from '@/lib/sort';
import { filterHref, isDefault, type Filters } from '@/lib/song-filters';
import ViewToggle from './ViewToggle';
import type { Country, Genre, SongStatus } from '@/lib/types';
import type { ViewMode } from '@/lib/view';

const STATUS_LABEL: Record<SongStatus, MessageKey> = {
  draft: 'status.draft',
  pending: 'status.pending',
  published: 'status.published',
  rejected: 'status.rejected'
};

/**
 * Barre de recherche et de filtres, partagée par le catalogue, « mon espace »
 * et la modération.
 *
 * **Un seul formulaire GET**, sans JavaScript : recherche, listes et case à
 * cocher partent ensemble, et l'état des filtres vit dans l'URL — donc
 * partageable, rechargeable, et lisible dans l'historique.
 *
 * **`hidden` n'est pas un détail de plomberie.** Un formulaire GET remplace
 * toute la chaîne de requête au lieu de la compléter : sans ces champs cachés,
 * filtrer depuis l'onglet « favoris » de mon espace ou depuis l'onglet
 * « publiées » de la modération renverrait à l'onglet par défaut. C'est la même
 * raison qui fait passer le tri du catalogue en champ caché.
 *
 * Chaque écran choisit ses contrôles. Le déposant n'a pas de sens dans « mon
 * espace », où tout est à vous ; le statut n'en a pas dans le catalogue, qui ne
 * montre que du publié. Plutôt qu'une barre qui devine, chaque page dit ce
 * qu'elle veut voir.
 */
export default async function SongFilterBar({
  base,
  filters: f,
  countries,
  genres,
  authors = [],
  show,
  hidden,
  total,
  view
}: {
  /** chemin canonique de l'écran : `/chansons`, `/me`, `/admin` */
  base: string;
  filters: Filters;
  countries: Country[];
  genres: Genre[];
  /** déposants proposés ; inutile si `show.auteur` est faux */
  authors?: { username: string; name: string }[];
  show: { auteur?: boolean; statut?: boolean; tab?: boolean; sort?: boolean };
  /** paramètres à conserver hors filtres : onglet courant, principalement */
  hidden?: Record<string, string>;
  total: number;
  view: ViewMode;
}) {
  const { locale, t } = await getT();
  const entries = Object.entries(hidden ?? {}).filter(([, value]) => value);

  return (
    <div className="filter-bar">
      <form className="search" role="search">
        {entries.map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}

        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          stroke="var(--fg-mute)"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="5.5" />
          <line x1="13.2" y1="13.2" x2="17" y2="17" />
        </svg>
        <input
          className="input"
          name="q"
          defaultValue={f.q}
          placeholder={t('songs.searchPlaceholder')}
          aria-label={t('common.search')}
        />
        {show.sort && f.sort !== DEFAULT_SORT && (
          <input type="hidden" name="tri" value={f.sort} />
        )}

        <label className="visually-hidden" htmlFor="f-genre">{t('editor.field.genre')}</label>
        <select id="f-genre" name="genre" className="input" defaultValue={f.genre}>
          <option value="">{t('filter.allGenres')}</option>
          {genres.map((g) => (
            <option key={g.code} value={g.code}>{g.label}</option>
          ))}
        </select>

        <label className="visually-hidden" htmlFor="f-pays">{t('editor.field.country')}</label>
        <select id="f-pays" name="pays" className="input" defaultValue={f.pays}>
          <option value="">{t('filter.allCountries')}</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>{countryLabel(c, locale)}</option>
          ))}
        </select>

        {show.auteur && (
          <>
            <label className="visually-hidden" htmlFor="f-auteur">{t('rows.by')}</label>
            <select id="f-auteur" name="auteur" className="input" defaultValue={f.auteur}>
              <option value="">{t('filter.allAuthors')}</option>
              {authors.map((a) => (
                <option key={a.username} value={a.username}>{a.name}</option>
              ))}
            </select>
          </>
        )}

        {show.statut && (
          <>
            <label className="visually-hidden" htmlFor="f-statut">{t('filter.status')}</label>
            <select id="f-statut" name="statut" className="input" defaultValue={f.statut}>
              <option value="">{t('filter.allStatuses')}</option>
              {(Object.keys(STATUS_LABEL) as SongStatus[]).map((s) => (
                <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>
              ))}
            </select>
          </>
        )}

        {show.tab && (
          <label className="check tab-filter">
            <input type="checkbox" name="tab" value="1" defaultChecked={f.tab} />
            <span>{t('filter.withTab')}</span>
          </label>
        )}

        <button className="btn sm" type="submit">{t('filter.apply')}</button>
      </form>

      {!isDefault(f) && (
        <Link className="btn sm" href={filterHref(base, EMPTY, 1, hidden)}>
          {t('common.clear')}
        </Link>
      )}
      <span className="spacer" style={{ flex: 1 }} />
      {/* « 1 résultats » se lisait sur toute recherche précise */}
      <span className="count">{plural(t, total, 'songs.count', 'songs.countMany')}</span>
      <ViewToggle mode={view} />
    </div>
  );
}

/** Aucun filtre : ce que « Effacer » rétablit, sans toucher à l'onglet. */
const EMPTY: Filters = {
  q: '',
  genre: '',
  pays: '',
  tab: false,
  auteur: '',
  statut: '',
  sort: DEFAULT_SORT
};
