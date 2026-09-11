'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bulkUpdateSongs } from '@/app/actions/songs';
import { countryLabel } from '@/lib/countries';
import { plural } from '@/lib/i18n';
import { useI18n } from './I18nProvider';
import type { Country, Genre, SongVisibility } from '@/lib/types';

/** `''` = ne pas toucher au champ. */
type Choice = '' | SongVisibility;

/** Idem pour la déclaration de droits, qu'on peut poser comme retirer. */
type RightsChoice = '' | 'yes' | 'no';

/**
 * Barre d'édition groupée : visibilité, provenance, genre, album, année.
 *
 * Chaque champ laissé vide est **absent de la requête**, pas envoyé à vide :
 * sinon appliquer « genre = Blues » à trente chansons effacerait au passage
 * trente albums et trente années. C'est la raison d'être du choix
 * « ne pas changer », qui est aussi l'état par défaut.
 *
 * Conséquence assumée : cet écran ne sait pas *vider* un album ou une année.
 * Un champ vide veut dire « laisse tranquille », et les deux sens ne tiennent
 * pas dans une même case. L'éditeur d'une chanson, lui, sait le faire.
 */
export default function BulkSongEdit({
  ids,
  countries,
  genres,
  onDone
}: {
  ids: string[];
  countries: Country[];
  genres: Genre[];
  onDone: () => void;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [visibility, setVisibility] = useState<Choice>('');
  const [rights, setRights] = useState<RightsChoice>('');
  const [country, setCountry] = useState('');
  const [genre, setGenre] = useState('');
  const [album, setAlbum] = useState('');
  const [year, setYear] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const nothing =
    !visibility && !rights && !country && !genre && !album.trim() && !year.trim();

  const apply = () =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      const res = await bulkUpdateSongs(ids, {
        ...(visibility ? { visibility } : {}),
        // `rights` vaut '' tant que rien n'a été choisi : la clé reste absente,
        // et la déclaration des chansons sélectionnées n'est pas touchée
        ...(rights ? { rights_ack: rights === 'yes' } : {}),
        ...(country ? { country } : {}),
        ...(genre ? { genre } : {}),
        ...(album.trim() ? { album } : {}),
        ...(year.trim() ? { year } : {})
      });
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setNotice(plural(t, res.updated ?? 0, 'bulk.doneOne', 'bulk.doneMany'));
      setVisibility('');
      setRights('');
      setCountry('');
      setGenre('');
      setAlbum('');
      setYear('');
      onDone();
      router.refresh();
    });

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <span className="field" style={{ flex: '0 0 150px' }}>
          <label htmlFor="bulk-vis">{t('bulk.visibility')}</label>
          <select
            id="bulk-vis"
            className="input"
            value={visibility}
            disabled={pending}
            onChange={(e) => setVisibility(e.target.value as Choice)}
          >
            <option value="">{t('bulk.keep')}</option>
            <option value="public">{t('bulk.public')}</option>
            <option value="private">{t('bulk.private')}</option>
          </select>
        </span>

        <span className="field" style={{ flex: '1 1 210px' }}>
          <label htmlFor="bulk-rights">{t('bulk.rights')}</label>
          <select
            id="bulk-rights"
            className="input"
            value={rights}
            disabled={pending}
            onChange={(e) => setRights(e.target.value as RightsChoice)}
          >
            <option value="">{t('bulk.keep')}</option>
            <option value="yes">{t('bulk.rightsYes')}</option>
            <option value="no">{t('bulk.rightsNo')}</option>
          </select>
        </span>

        <span className="field" style={{ flex: '1 1 150px' }}>
          <label htmlFor="bulk-country">{t('editor.field.country')}</label>
          <select
            id="bulk-country"
            className="input"
            value={country}
            disabled={pending}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">{t('bulk.keep')}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {countryLabel(c, locale)}
              </option>
            ))}
          </select>
        </span>

        <span className="field" style={{ flex: '1 1 150px' }}>
          <label htmlFor="bulk-genre">{t('editor.field.genre')}</label>
          <select
            id="bulk-genre"
            className="input"
            value={genre}
            disabled={pending}
            onChange={(e) => setGenre(e.target.value)}
          >
            <option value="">{t('bulk.keep')}</option>
            {genres.map((g) => (
              <option key={g.code} value={g.code}>
                {g.label}
              </option>
            ))}
          </select>
        </span>

        <span className="field" style={{ flex: '1 1 180px' }}>
          <label htmlFor="bulk-album">{t('editor.field.album')}</label>
          <input
            id="bulk-album"
            className="input"
            value={album}
            disabled={pending}
            onChange={(e) => setAlbum(e.target.value)}
          />
        </span>

        <span className="field" style={{ flex: '0 0 100px' }}>
          <label htmlFor="bulk-year">{t('editor.field.year')}</label>
          <input
            id="bulk-year"
            className="input"
            inputMode="numeric"
            maxLength={4}
            value={year}
            disabled={pending}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </span>

        <button className="btn primary" disabled={pending || nothing} onClick={apply}>
          {pending ? t('bulk.applying') : t('bulk.apply', { count: ids.length })}
        </button>
      </div>

      {/*
        Le texte intégral de ce qu'on s'apprête à déclarer, et sur combien de
        chansons. Un libellé abrégé dans une liste déroulante ne suffit pas pour
        une affirmation juridique appliquée à trente morceaux d'un seul clic.
      */}
      {rights === 'yes' && (
        <p className="note-box" style={{ margin: 0 }}>
          <span className="eyebrow k">{t('bulk.rights')}</span>
          <span className="v">
            {t('editor.rights')}{' '}
            <strong>{plural(t, ids.length, 'bulk.rightsOne', 'bulk.rightsMany')}</strong>
          </span>
        </p>
      )}

      <span className="muted" style={{ fontSize: 12.5 }}>
        {t('bulk.hint')}
      </span>

      {notice && <span className="success" role="status">{notice}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
