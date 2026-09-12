'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { parse, normalize, uniqueChords } from '@/lib/chordpro';
import { parseYouTubeId } from '@/lib/youtube';
import type { Song } from '@/lib/types';
import Sheet from './Sheet';
import ChordDiagram from './ChordDiagram';
import QueueBar from './QueueBar';
import type { QueueNav } from '@/lib/queue';
import Metronome from './Metronome';
import YouTubePlayer, { type PlayerHandle } from './YouTubePlayer';
import { useLocalePath, useT } from './I18nProvider';

interface Props {
  song: Song;
  /** file de lecture (playlist ou favoris), si la page en fournit une */
  queue?: QueueNav | null;
  /** lancer la vidéo dès qu'elle est prête (arrivée depuis « Suivant ») */
  autoplay?: boolean;
  children?: React.ReactNode; // actions (favori, playlist…) injectées par la page
}

const LS_AUTONEXT = 'ap.queue.autonext';

/** Page de lecture : barre d'outils, partition, vidéo, défilement auto. */
export default function SongViewer({ song, queue = null, autoplay = false, children }: Props) {
  const router = useRouter();
  const lp = useLocalePath();
  const t = useT();
  const parsed = useMemo(() => parse(normalize(song.content || '')), [song.content]);

  const [transpose, setTranspose] = useState(0);
  const [capo, setCapo] = useState(song.capo || 0);
  const [fontSize, setFontSize] = useState(17);
  const [flat, setFlat] = useState(false);
  const [french, setFrench] = useState(false);
  const [columns, setColumns] = useState(false);
  const [hideChords, setHideChords] = useState(false);
  const [showVideo, setShowVideo] = useState(Boolean(parseYouTubeId(song.video_url)));
  const [showMetro, setShowMetro] = useState(false);
  const [speed, setSpeed] = useState(30);
  const [scrolling, setScrolling] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [autoNext, setAutoNext] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_AUTONEXT);
      if (raw != null) setAutoNext(raw === '1');
    } catch {
      /* stockage indisponible : on garde la valeur par défaut */
    }
  }, []);

  const changeAutoNext = (v: boolean) => {
    setAutoNext(v);
    try {
      localStorage.setItem(LS_AUTONEXT, v ? '1' : '0');
    } catch {
      /* ignoré */
    }
  };

  const playerRef = useRef<PlayerHandle | null>(null);
  const rafRef = useRef<number | null>(null);
  const videoId = parseYouTubeId(song.video_url);

  const chords = useMemo(
    () => uniqueChords(parsed, { transpose, capo, flat }),
    [parsed, transpose, capo, flat]
  );

  /**
   * Chanson sans vidéo atteinte par « suivant » : c'est le défilement qui
   * tient lieu de lecture. Sans ça l'enchaînement s'arrêtait net sur le
   * premier morceau dépourvu de vidéo — la moitié du catalogue.
   */
  useEffect(() => {
    if (autoplay && !videoId) setScrolling(true);
  }, [autoplay, videoId]);

  /**
   * Le défilement tourne dans une boucle d'animation dont les dépendances
   * sont volontairement figées : passer `queue` ou `autoNext` en dépendances
   * relancerait la boucle à chaque rendu et saccaderait le défilement. La
   * décision d'enchaîner est donc lue au dernier moment, dans une ref.
   */
  const advanceRef = useRef<() => void>(() => {});
  useEffect(() => {
    advanceRef.current = () => {
      if (!videoId && autoNext && queue?.nextHref) router.push(lp(queue.nextHref));
    };
  }, [videoId, autoNext, queue, router, lp]);

  /* défilement automatique */
  useEffect(() => {
    if (!scrolling) return;
    let last = 0;
    let acc = 0;
    const step = (ts: number) => {
      if (!last) last = ts;
      acc += (speed * (ts - last)) / 1000;
      last = ts;
      const px = Math.floor(acc);
      if (px >= 1) {
        window.scrollBy(0, px);
        acc -= px;
      }
      if (window.scrollY + window.innerHeight >= document.body.scrollHeight - 2) {
        setScrolling(false);
        // bas de la partition : pour une chanson sans vidéo, c'est la fin du
        // morceau, donc le moment d'enchaîner
        advanceRef.current();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [scrolling, speed]);

  /* raccourcis clavier */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.key === ' ') { e.preventDefault(); setScrolling((s) => !s); }
      else if (e.key === '+' || e.key === '=') setTranspose((v) => Math.min(11, v + 1));
      else if (e.key === '-') setTranspose((v) => Math.max(-11, v - 1));
      else if (e.key === 'k') playerRef.current?.toggle();
      else if (e.key === 'ArrowLeft') playerRef.current?.seek(Math.max(0, playerRef.current.time() - 5));
      else if (e.key === 'ArrowRight') playerRef.current?.seek(playerRef.current.time() + 5);
      else if (e.key === 'n' && queue?.nextHref) router.push(lp(queue.nextHref));
      else if (e.key === 'p' && queue?.prevHref) router.push(lp(queue.prevHref));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queue, router]);

  /* suivi de la vidéo : surligne la section en cours */
  const timedItems = useMemo(
    () =>
      parsed.items
        .map((it, i) => ({ i, time: 'time' in it ? it.time : null }))
        .filter((x): x is { i: number; time: number } => x.time != null),
    [parsed]
  );

  const handleTime = (sec: number) => {
    if (!timedItems.length) return;
    let idx: number | null = null;
    for (const x of timedItems) if (x.time <= sec + 0.15) idx = x.i;
    setActiveIndex(idx);
  };

  useEffect(() => {
    if (activeIndex == null || scrolling) return;
    const el = document.querySelector('.sheet .now');
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 120) {
      window.scrollTo({ top: window.scrollY + r.top - window.innerHeight * 0.35, behavior: 'smooth' });
    }
  }, [activeIndex, scrolling]);

  return (
    <div style={{ ['--sheet-size' as string]: `${fontSize}px` }}>
      <div className="song-toolbar">
        <div className="tool-group" role="group" aria-label={t('viewer.transpose')}>
          <button className="btn" aria-label={t('a11y.transposeDown')} onClick={() => setTranspose((v) => Math.max(-11, v - 1))}>−</button>
          <button className="readout" onClick={() => setTranspose(0)} aria-label={t('a11y.transposeReset')}>
            {transpose > 0 ? `+${transpose}` : transpose}
          </button>
          <button className="btn" aria-label={t('a11y.transposeUp')} onClick={() => setTranspose((v) => Math.min(11, v + 1))}>+</button>
          <span className="lbl" aria-hidden="true">{t('viewer.key')}</span>
        </div>

        <div className="tool-group" role="group" aria-label={t('viewer.capo')}>
          <button className="btn" aria-label={t('a11y.capoDown')} onClick={() => setCapo((c) => Math.max(0, c - 1))}>−</button>
          <button className="readout" onClick={() => setCapo(song.capo || 0)} aria-label={t('a11y.capoReset')}>{capo}</button>
          <button className="btn" aria-label={t('a11y.capoUp')} onClick={() => setCapo((c) => Math.min(11, c + 1))}>+</button>
          <span className="lbl" aria-hidden="true">{t('viewer.capo')}</span>
        </div>

        <div className="tool-group" role="group" aria-label={t('viewer.textSize')}>
          <button className="btn" aria-label={t('a11y.fontSmaller')} onClick={() => setFontSize((f) => Math.max(11, f - 1))}>A−</button>
          <button className="btn" aria-label={t('a11y.fontLarger')} onClick={() => setFontSize((f) => Math.min(34, f + 1))}>A+</button>
        </div>

        <button className={`btn${flat ? ' on' : ''}`} onClick={() => setFlat((v) => !v)} title={t('viewer.flatSharp')} aria-label={t('viewer.flatSharp')} aria-pressed={flat}>♭/♯</button>
        <button className={`btn${french ? ' on' : ''}`} onClick={() => setFrench((v) => !v)} title={t('viewer.frenchNotation')} aria-label={t('viewer.frenchNotation')} aria-pressed={french}>Do</button>
        <button className={`btn${columns ? ' on' : ''}`} onClick={() => setColumns((v) => !v)} title={t('viewer.twoColumns')} aria-label={t('viewer.twoColumns')} aria-pressed={columns}>▥</button>
        <button className={`btn${hideChords ? ' on' : ''}`} onClick={() => setHideChords((v) => !v)} title={t('viewer.hideChords')} aria-label={t('viewer.hideChords')} aria-pressed={hideChords}>Aa</button>
        {videoId && (
          <button className={`btn${showVideo ? ' on' : ''}`} onClick={() => setShowVideo((v) => !v)} aria-pressed={showVideo}>{t('viewer.video')}</button>
        )}
        <button
          className={`btn${showMetro ? ' on' : ''}`}
          onClick={() => setShowMetro((v) => !v)}
          title={t('metro.label')}
          aria-label={t('metro.label')}
          aria-pressed={showMetro}
        >
          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="M7.4 2.6h5.2l3.1 14.8H4.3z" />
            <line x1="10" y1="17.4" x2="13.4" y2="6.2" strokeLinecap="round" />
          </svg>
        </button>
        <button className="btn" onClick={() => window.print()} title={t('viewer.print')} aria-label={t('viewer.print')}>⎙</button>

        <span className="spacer" />
        {children}
      </div>

      {showMetro && <Metronome />}

      {queue && queue.total > 0 && (
        <QueueBar queue={queue} autoNext={autoNext} onAutoNextChange={changeAutoNext} />
      )}

      {showVideo && videoId && (
        <YouTubePlayer
          videoId={videoId}
          onTime={handleTime}
          handleRef={playerRef}
          autoplay={autoplay}
          onEnded={() => {
            // « répéter une » l'emporte sur l'enchaînement : c'est un choix
            // explicite, pris après coup, sur la chanson qu'on écoute
            if (queue?.loop === 'one') {
              playerRef.current?.seek(0);
              playerRef.current?.play();
              return;
            }
            if (autoNext && queue?.nextHref) router.push(lp(queue.nextHref));
          }}
        />
      )}

      {chords.length > 0 && (
        <div className="chord-strip">
          {chords.map((c) => (
            <ChordDiagram key={c} chord={c} width={96} />
          ))}
        </div>
      )}

      {/*
        Une chanson peut n'être qu'une vidéo — un karaoké, un tuto. Sans ce mot,
        la page montrerait un blanc entre la barre d'outils et le défilement
        automatique, qu'on prendrait pour un chargement raté.

        Le test porte sur `song.content`, pas sur `parsed.items` : un contenu
        vide donne quand même un item — une ligne blanche — et la partition
        paraîtrait remplie.
      */}
      {!song.content?.trim() ? (
        <p className="muted" style={{ margin: '26px 0' }}>{t('viewer.noSheet')}</p>
      ) : (
        <Sheet
          song={parsed}
          options={{ transpose, capo, flat, french, columns, hideChords }}
          activeIndex={activeIndex}
          onSeek={(sec) => {
            setShowVideo(true);
            playerRef.current?.seek(sec);
            playerRef.current?.play();
          }}
        />
      )}

      <div className="end-pad" />

      <div className="scrollbar-ui">
        <button
          className={`btn primary${scrolling ? ' on' : ''}`}
          aria-pressed={scrolling}
          onClick={() => setScrolling((s) => !s)}
        >
          {scrolling ? t('viewer.pause') : t('viewer.scroll')}
        </button>
        <input
          type="range"
          min={5}
          max={120}
          value={speed}
          aria-label={t('a11y.speed')}
          onChange={(e) => setSpeed(+e.target.value)}
        />
        <span className="readout">{speed}</span>
        <button className="btn" title={t('viewer.top')} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>
      </div>
    </div>
  );
}
