'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from '@/components/LocaleLink';
import {
  previewYouTubeImport,
  importYouTubeSongs,
  type ImportCandidate
} from '@/app/actions/youtube-import';
import { plural } from '@/lib/i18n';
import { countryLabel } from '@/lib/countries';
import { useI18n } from './I18nProvider';
import type { Country, Genre } from '@/lib/types';

type Row = ImportCandidate & { selected: boolean };

/**
 * Import YouTube : analyse, correction ligne à ligne, création.
 *
 * Un lien de playlist donne plusieurs lignes, un lien de vidéo une seule — le
 * même écran sert les deux, seul l'habillage change (pas de playlist à créer
 * pour une vidéo seule, pas de boutons « tout cocher » pour une ligne).
 *
 * Le découpage artiste / titre est une heuristique — d'où l'étape de relecture
 * obligatoire avant écriture.
 */
export default function YouTubeImport({
  configured,
  genres,
  countries
}: {
  configured: boolean;
  genres: Genre[];
  countries: Country[];
}) {
  const { locale, t } = useI18n();
  const [url, setUrl] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [kind, setKind] = useState<'playlist' | 'video'>('playlist');
  const [playlistName, setPlaylistName] = useState('');
  const [withPlaylist, setWithPlaylist] = useState(true);
  const [truncated, setTruncated] = useState(false);
  // champs communs à toutes les chansons créées ; vides = la base décide
  const [genre, setGenre] = useState('');
  const [country, setCountry] = useState('');
  const [year, setYear] = useState('');
  const [album, setAlbum] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [doneHref, setDoneHref] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = useMemo(() => (rows ?? []).filter((r) => r.selected), [rows]);

  const analyse = () =>
    startTransition(async () => {
      setError(null);
      setStatus(null);
      setDoneHref(null);
      setRows(null);
      const res = await previewYouTubeImport(url);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      const list = (res.candidates ?? []).map((c) => ({ ...c, selected: !c.exists }));
      const source = res.kind ?? 'playlist';
      setRows(list);
      setKind(source);
      setPlaylistName(res.playlistName ?? '');
      setTruncated(Boolean(res.truncated));
      setStatus(
        source === 'video'
          ? t('import.foundVideo', { name: list[0]?.rawTitle ?? '' })
          : t('import.found', { count: list.length, name: res.playlistName ?? '' })
      );
    });

  const patch = (videoId: string, change: Partial<Row>) =>
    setRows((prev) => prev?.map((r) => (r.videoId === videoId ? { ...r, ...change } : r)) ?? null);

  const setAll = (value: boolean) =>
    setRows((prev) => prev?.map((r) => ({ ...r, selected: value && !r.exists })) ?? null);

  const run = () =>
    startTransition(async () => {
      setError(null);
      setStatus(null);
      const res = await importYouTubeSongs(
        selected.map(({ videoId, title, artist }) => ({ videoId, title, artist })),
        // une vidéo seule ne mérite pas une playlist d'un morceau
        kind === 'playlist' && withPlaylist ? playlistName : null,
        { genre, country, year, album }
      );
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setStatus(
        t('import.done', { created: res.created ?? 0, skipped: res.skipped ?? 0 })
      );
      // une erreur non bloquante : chansons créées, playlist en échec
      if (res.error) setError(res.error);
      setDoneHref(res.playlistId ? `/playlists/${res.playlistId}` : '/me?vue=chansons');
      setRows(null);
    });

  if (!configured) {
    return (
      <div className="note-box">
        <span className="eyebrow k">{t('import.notConfiguredTitle')}</span>
        <span className="v">{t('import.notConfigured')}</span>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="field" style={{ maxWidth: 560 }}>
        <label htmlFor="yt-url">{t('import.urlLabel')}</label>
        <div className="row">
          <input
            id="yt-url"
            className="input"
            style={{ flex: 1, minWidth: 260 }}
            placeholder={t('import.urlPlaceholder')}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && url.trim() && !pending) analyse();
            }}
          />
          <button className="btn primary" disabled={pending || !url.trim()} onClick={analyse}>
            {pending && !rows ? t('import.analysing') : t('import.analyse')}
          </button>
        </div>
      </div>

      <p aria-live="polite" className="muted" style={{ margin: 0, minHeight: 20 }}>
        {status}
        {doneHref && (
          <>
            {' '}
            <Link href={doneHref}>{t('import.openResult')}</Link>
          </>
        )}
      </p>

      {error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      {truncated && (
        <p className="muted" style={{ margin: 0 }}>
          {t('import.truncated')}
        </p>
      )}

      {rows && rows.length > 0 && (
        <>
          {rows.length > 1 && (
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row">
                <button className="btn sm" onClick={() => setAll(true)} disabled={pending}>
                  {t('import.selectAll')}
                </button>
                <button className="btn sm" onClick={() => setAll(false)} disabled={pending}>
                  {t('import.selectNone')}
                </button>
              </div>
              <span className="muted" style={{ fontSize: 13 }}>
                {plural(t, selected.length, 'import.selectedOne', 'import.selectedMany')}
              </span>
            </div>
          )}

          <ul className="list">
            {rows.map((row) => (
              <li key={row.videoId} style={{ alignItems: 'flex-start', gap: 12 }}>
                <span className="row" style={{ gap: 12, flex: 1, alignItems: 'flex-start' }}>
                  <input
                    type="checkbox"
                    checked={row.selected}
                    disabled={row.exists || pending}
                    aria-label={t('import.keepRow', { title: row.rawTitle })}
                    onChange={(e) => patch(row.videoId, { selected: e.target.checked })}
                    style={{ marginTop: 9, accentColor: 'var(--accent)' }}
                  />
                  <span className="stack" style={{ gap: 6, flex: 1, minWidth: 240 }}>
                    <span className="row" style={{ gap: 8 }}>
                      <label className="visually-hidden" htmlFor={`yt-a-${row.videoId}`}>
                        {t('import.rowArtist', { title: row.rawTitle })}
                      </label>
                      <input
                        id={`yt-a-${row.videoId}`}
                        className="input sm"
                        style={{ width: 170 }}
                        placeholder={t('import.colArtist')}
                        value={row.artist}
                        disabled={row.exists || pending}
                        onChange={(e) => patch(row.videoId, { artist: e.target.value })}
                      />
                      <label className="visually-hidden" htmlFor={`yt-t-${row.videoId}`}>
                        {t('import.rowTitle', { title: row.rawTitle })}
                      </label>
                      <input
                        id={`yt-t-${row.videoId}`}
                        className="input sm"
                        style={{ flex: 1, minWidth: 180 }}
                        placeholder={t('import.colTitle')}
                        value={row.title}
                        disabled={row.exists || pending}
                        onChange={(e) => patch(row.videoId, { title: e.target.value })}
                      />
                    </span>
                    <span className="muted" style={{ fontSize: 12.5 }}>
                      {row.rawTitle}
                    </span>
                  </span>
                </span>
                {row.exists && row.existingSlug && (
                  <Link className="badge" href={`/chansons/${row.existingSlug}`}>
                    {t('import.existing')}
                  </Link>
                )}
              </li>
            ))}
          </ul>

          <div className="card stack" style={{ gap: 12 }}>
            <div className="eyebrow">{t('import.commonTitle')}</div>
            <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <span className="field" style={{ flex: '1 1 170px' }}>
                <label htmlFor="yt-genre">{t('editor.field.genre')}</label>
                <select
                  id="yt-genre"
                  className="input"
                  value={genre}
                  disabled={pending}
                  onChange={(e) => setGenre(e.target.value)}
                >
                  <option value="">{t('import.keepDefault')}</option>
                  {genres.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </span>

              <span className="field" style={{ flex: '1 1 170px' }}>
                <label htmlFor="yt-country">{t('editor.field.country')}</label>
                <select
                  id="yt-country"
                  className="input"
                  value={country}
                  disabled={pending}
                  onChange={(e) => setCountry(e.target.value)}
                >
                  <option value="">{t('import.keepDefault')}</option>
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {countryLabel(c, locale)}
                    </option>
                  ))}
                </select>
              </span>

              <span className="field" style={{ flex: '0 0 110px' }}>
                <label htmlFor="yt-year">{t('editor.field.year')}</label>
                <input
                  id="yt-year"
                  className="input"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="1998"
                  value={year}
                  disabled={pending}
                  onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              </span>

              <span className="field" style={{ flex: '1 1 200px' }}>
                <label htmlFor="yt-album">{t('editor.field.album')}</label>
                <input
                  id="yt-album"
                  className="input"
                  value={album}
                  disabled={pending}
                  onChange={(e) => setAlbum(e.target.value)}
                />
              </span>
            </div>
            <span className="muted" style={{ fontSize: 12.5 }}>
              {t('import.commonHint')}
            </span>
          </div>

          {kind === 'playlist' && (
            <label className="check">
              <input
                type="checkbox"
                checked={withPlaylist}
                disabled={pending}
                onChange={(e) => setWithPlaylist(e.target.checked)}
              />
              <span>{t('import.createPlaylist', { name: playlistName })}</span>
            </label>
          )}

          <p className="muted" style={{ margin: 0, maxWidth: 620, fontSize: 13 }}>
            {t('import.draftNotice')}
          </p>

          <div className="row">
            <button
              className="btn primary"
              disabled={pending || selected.length === 0}
              onClick={run}
            >
              {pending
                ? t('import.running')
                : plural(t, selected.length, 'import.runOne', 'import.runMany')}
            </button>
          </div>
        </>
      )}

      {rows && rows.length === 0 && <p className="muted">{t('import.empty')}</p>}
    </div>
  );
}
