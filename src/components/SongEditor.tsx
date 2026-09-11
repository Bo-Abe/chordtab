'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { parse, normalize, plainToChordPro, hasTab } from '@/lib/chordpro';
import { saveSong, type SongInput } from '@/app/actions/songs';
import { countryLabel } from '@/lib/countries';
import { DEFAULT_COUNTRY, DEFAULT_GENRE } from '@/lib/genres';
import type { Country, Genre, Song, SongVisibility } from '@/lib/types';
import Sheet from './Sheet';
import ChordDiagram from './ChordDiagram';
import ImageUploader from './ImageUploader';
import { useI18n, useLocalePath } from './I18nProvider';

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const TYPES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '6', 'm6', '9', 'add9', 'dim', 'aug', 'm7b5'];

export default function SongEditor({
  song,
  countries = [],
  genres = []
}: {
  song?: Song;
  countries?: Country[];
  genres?: Genre[];
}) {
  const router = useRouter();
  const lp = useLocalePath();
  const { locale, t } = useI18n();
  // une chanson déjà passée par la publication se re-soumet, elle ne se crée pas
  const isRevision = Boolean(song?.published_at);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState(song?.title ?? '');
  const [artist, setArtist] = useState(song?.artist ?? '');
  const [album, setAlbum] = useState(song?.album ?? '');
  const [year, setYear] = useState(song?.year ? String(song.year) : '');
  const [songKey, setSongKey] = useState(song?.song_key ?? '');
  const [capo, setCapo] = useState(song?.capo ?? 0);
  const [videoUrl, setVideoUrl] = useState(song?.video_url ?? '');
  const [content, setContent] = useState(song?.content || t('editor.template'));
  const [coverUrl, setCoverUrl] = useState<string | null>(song?.cover_url ?? null);
  // à la création on pré-sélectionne, en édition on garde ce qui est stocké —
  // y compris « non renseigné », qu'il ne faut pas écraser en silence
  const [country, setCountry] = useState(song ? (song.country ?? '') : DEFAULT_COUNTRY);
  const [genre, setGenre] = useState(song ? (song.genre ?? '') : DEFAULT_GENRE);
  const [visibility, setVisibility] = useState<SongVisibility>(song?.visibility ?? 'public');
  const [rights, setRights] = useState(song?.rights_ack ?? false);

  const [showHelp, setShowHelp] = useState(false);
  const [picker, setPicker] = useState<{ root: string; type: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const parsed = useMemo(() => parse(normalize(content)), [content]);
  // simple retour d'information : la valeur qui compte est la colonne
  // générée `songs.has_tab`, calculée par la base avec la même règle
  const tab = useMemo(() => hasTab(content), [content]);

  const insert = (txt: string) => {
    const ta = textRef.current;
    if (!ta) return;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const next = content.slice(0, s) + txt + content.slice(e);
    setContent(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = s + txt.length;
    });
  };

  const submit = (asSubmission: boolean) => {
    setError(null);
    setNotice(null);
    const input: SongInput = {
      id: song?.id,
      title, artist, album, year,
      song_key: songKey,
      capo,
      content,
      video_url: videoUrl,
      cover_url: coverUrl,
      country,
      genre,
      visibility,
      rights_ack: rights,
      submit: asSubmission
    };
    startTransition(async () => {
      const res = await saveSong(input);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      if (asSubmission) {
        router.push(lp('/me?envoye=1'));
      } else {
        setNotice(t('editor.draftSaved'));
        if (!song && res.slug) router.replace(lp(`/chansons/${res.slug}/modifier`));
        router.refresh();
      }
    });
  };

  return (
    <div className="stack">
      <div className="form-grid">
        <div className="field">
          <label htmlFor="t">{t('editor.field.title')} *</label>
          <input id="t" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="a">{t('editor.field.artist')}</label>
          <input id="a" className="input" value={artist} onChange={(e) => setArtist(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="al">{t('editor.field.album')}</label>
          <input id="al" className="input" value={album ?? ''} onChange={(e) => setAlbum(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="y">{t('editor.field.year')}</label>
          <input id="y" className="input" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="co">{t('editor.field.country')}</label>
          <select
            id="co"
            className="input"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">{t('editor.countryNone')}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {countryLabel(c, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ge">{t('editor.field.genre')}</label>
          <select
            id="ge"
            className="input"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
          >
            <option value="">{t('editor.countryNone')}</option>
            {genres.map((g) => (
              <option key={g.code} value={g.code}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="k">{t('editor.field.key')}</label>
          <input id="k" className="input" value={songKey ?? ''} onChange={(e) => setSongKey(e.target.value)} placeholder="G" />
        </div>
        <div className="field">
          <label htmlFor="c">{t('editor.field.capo')}</label>
          <input
            id="c" className="input" type="number" min={0} max={11}
            value={capo} onChange={(e) => setCapo(Math.max(0, Math.min(11, Number(e.target.value) || 0)))}
          />
        </div>
        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="v">{t('editor.field.video')}</label>
          <input
            id="v" className="input" value={videoUrl ?? ''} spellCheck={false}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtu.be/…"
          />
        </div>
      </div>

      <div className="card stack">
        <ImageUploader
          bucket="covers"
          value={coverUrl}
          onChange={setCoverUrl}
          label={t('editor.coverLabel')}
          maxMB={4}
          shape="wide"
        />
        <div className="field">
          <label htmlFor="cu">{t('editor.field.coverUrl')}</label>
          <input
            id="cu"
            className="input"
            value={coverUrl ?? ''}
            spellCheck={false}
            onChange={(e) => setCoverUrl(e.target.value.trim() || null)}
            placeholder="https://…"
          />
          <span className="muted" style={{ fontSize: 12 }}>{t('editor.coverHint')}</span>
        </div>
      </div>

      <label className="check">
        <input
          type="checkbox"
          checked={visibility === 'private'}
          onChange={(e) => setVisibility(e.target.checked ? 'private' : 'public')}
        />
        <span>
          <strong>{t('editor.privateLabel')}</strong> {t('editor.privateHelp')}
        </span>
      </label>

      <div className="row">
        <button className="btn" onClick={() => setPicker({ root: 'C', type: '' })}>
          {t('editor.insertChord')}
        </button>
        <button
          className="btn"
          onClick={() => setContent(plainToChordPro(content))}
          title={t('editor.convertHint')}
        >
          {t('editor.convert')}
        </button>
        <button className="btn" onClick={() => insert('{time: 0:00}\n')}>{t('editor.addMarker')}</button>
        <button className="btn" onClick={() => insert('{sot}\ne|--------|\nB|--------|\nG|--------|\n{eot}\n')}>
          {t('editor.addTab')}
        </button>
        <button className="btn" onClick={() => setShowHelp((h) => !h)}>{t('editor.help')}</button>
      </div>

      {showHelp && (
        <div className="help-box">
          <ul>
            <li dangerouslySetInnerHTML={{ __html: t('editor.help.chord') }} />
            <li>
              <code>{'{c: ...}'}</code>, <code>#...</code>, <code>[...]</code>{' '}
              {t('editor.help.section')}
            </li>
            <li>
              <code>{'{soc: ...}'}</code> <code>{'{eoc}'}</code> {t('editor.help.chorus')}
            </li>
            <li>
              <code>{'{time: 1:24}'}</code> {t('editor.help.marker')}
            </li>
            <li>
              <code>{'{sot}'}</code> <code>{'{eot}'}</code> {t('editor.help.tab')}
            </li>
            <li dangerouslySetInnerHTML={{ __html: t('editor.help.convert') }} />
          </ul>
        </div>
      )}

      <div className="editor-grid">
        <textarea
          ref={textRef}
          value={content}
          spellCheck={false}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t('editor.contentPlaceholder')}
        />
        <div className="preview-pane">
          <Sheet song={parsed} options={{ capo }} />
        </div>
      </div>

      <p className="muted" style={{ marginTop: 6, fontSize: 13 }} role="status">
        {tab ? `✓ ${t('editor.tabFound')}` : t('editor.tabNone')}
      </p>

      <label className="check" hidden={visibility === 'private'}>
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
        <span>{t('editor.rights')}</span>
      </label>

      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success" role="status">{notice}</p>}

      <div className="row">
        <button
          className={`btn${visibility === 'private' ? ' primary' : ''}`}
          disabled={pending}
          onClick={() => submit(false)}
        >
          {visibility === 'private' ? t('common.save') : t('editor.saveDraft')}
        </button>
        {visibility === 'public' && (
          <button className="btn primary" disabled={pending} onClick={() => submit(true)}>
            {isRevision ? t('editor.resubmit') : t('editor.submit')}
          </button>
        )}
        {song?.status === 'published' && (
          <span className="muted">{t('editor.publishedWarning')}</span>
        )}
        {isRevision && song?.status !== 'published' && (
          <span className="muted">{t('editor.revisionPending')}</span>
        )}
      </div>

      {picker && (
        <div className="menu stack" style={{ position: 'fixed', inset: 'auto auto 20px 20px', maxWidth: 420 }}>
          <div className="row">
            {ROOTS.map((r) => (
              <button
                key={r}
                className={`btn sm${picker.root === r ? ' on' : ''}`}
                onClick={() => setPicker({ ...picker, root: r })}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="row">
            {TYPES.map((ty) => (
              <button
                key={ty || 'maj'}
                className={`btn sm${picker.type === ty ? ' on' : ''}`}
                onClick={() => setPicker({ ...picker, type: ty })}
              >
                {ty || t('editor.pickerMajor')}
              </button>
            ))}
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <ChordDiagram chord={picker.root + picker.type} width={120} />
          </div>
          <div className="row">
            <button
              className="btn primary"
              onClick={() => {
                insert(`[${picker.root}${picker.type}]`);
                setPicker(null);
              }}
            >
              {t('editor.insert')}
            </button>
            <button className="btn" onClick={() => setPicker(null)}>{t('common.close')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
