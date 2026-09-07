'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from './I18nProvider';

const MIN_BPM = 30;
const MAX_BPM = 260;
const DEFAULT_BPM = 100;
const BEATS = [2, 3, 4, 6] as const;
type Beats = (typeof BEATS)[number];
const STORE_KEY = 'ap.metronome';

/** Fenêtre d'écriture à l'avance et pas du planificateur, en secondes / ms. */
const SCHEDULE_AHEAD = 0.12;
const TICK_MS = 25;

/** Au-delà, deux frappes ne comptent plus comme un même tempo. */
const TAP_TIMEOUT_MS = 2500;

interface Stored {
  bpm: number;
  beats: Beats;
}

function clampBpm(value: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
}

function isBeats(value: number): value is Beats {
  return (BEATS as readonly number[]).includes(value);
}

/** Réglages du dernier passage. Confort local : jamais critique s'il manque. */
function loadStored(): Stored {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { bpm: DEFAULT_BPM, beats: 4 };
    const parsed = JSON.parse(raw) as Partial<Stored>;
    const beats = Number(parsed.beats);
    return {
      bpm: clampBpm(Number(parsed.bpm) || DEFAULT_BPM),
      beats: isBeats(beats) ? beats : 4
    };
  } catch {
    return { bpm: DEFAULT_BPM, beats: 4 };
  }
}

/**
 * Un clic : oscillateur court, plus aigu et plus fort sur le premier temps.
 * `time` est une date de l'horloge audio, pas de `Date.now()` — c'est ce qui
 * garde le tempo stable quand l'onglet est occupé.
 */
function click(ctx: AudioContext, time: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(accent ? 1560 : 990, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.28, time + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + 0.06);
}

/**
 * Métronome. Le son est synthétisé par l'API Web Audio — aucun fichier à
 * charger — et planifié à l'avance sur l'horloge audio : `setInterval` ne sert
 * qu'à remplir la file, jamais à donner le tempo, sinon il dériverait.
 */
export default function Metronome() {
  const t = useT();
  const [bpm, setBpm] = useState(DEFAULT_BPM);
  const [beats, setBeats] = useState<Beats>(4);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [unsupported, setUnsupported] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextTimeRef = useRef(0);
  const nextBeatRef = useRef(0);
  const queueRef = useRef<{ beat: number; time: number }[]>([]);
  const tapsRef = useRef<number[]>([]);

  // le planificateur tourne hors du cycle de rendu : il lit les réglages ici
  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beats);
  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    beatsRef.current = beats;
  }, [beats]);

  useEffect(() => {
    const stored = loadStored();
    setBpm(stored.bpm);
    setBeats(stored.beats);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ bpm, beats }));
    } catch {
      /* stockage refusé : les réglages valent pour cette visite */
    }
  }, [bpm, beats]);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    queueRef.current = [];
    setRunning(false);
    setBeat(-1);
    void ctxRef.current?.suspend();
  }, []);

  const start = useCallback(() => {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      setUnsupported(true);
      return;
    }

    const ctx = ctxRef.current ?? new Ctor();
    ctxRef.current = ctx;
    // le clic sur le bouton est le geste utilisateur qui débloque l'audio
    void ctx.resume();

    nextBeatRef.current = 0;
    queueRef.current = [];
    nextTimeRef.current = ctx.currentTime + 0.06;

    timerRef.current = window.setInterval(() => {
      const audio = ctxRef.current;
      if (!audio) return;
      while (nextTimeRef.current < audio.currentTime + SCHEDULE_AHEAD) {
        const current = nextBeatRef.current;
        click(audio, nextTimeRef.current, current === 0);
        queueRef.current.push({ beat: current, time: nextTimeRef.current });
        nextTimeRef.current += 60 / bpmRef.current;
        nextBeatRef.current = (current + 1) % beatsRef.current;
      }
    }, TICK_MS);

    setRunning(true);
  }, []);

  // le voyant suit l'horloge audio, pas le planificateur : sinon il s'allume
  // jusqu'à 120 ms avant le son
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const follow = () => {
      const ctx = ctxRef.current;
      if (ctx) {
        const queue = queueRef.current;
        while (queue.length > 0 && queue[0].time <= ctx.currentTime) {
          setBeat(queue.shift()!.beat);
        }
      }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      void ctxRef.current?.close();
    },
    []
  );

  const tap = () => {
    const now = performance.now();
    const recent = tapsRef.current.filter((time) => now - time < TAP_TIMEOUT_MS);
    recent.push(now);
    tapsRef.current = recent.slice(-5);
    if (tapsRef.current.length < 2) return;

    const taps = tapsRef.current;
    let total = 0;
    for (let i = 1; i < taps.length; i++) total += taps[i] - taps[i - 1];
    setBpm(clampBpm(60000 / (total / (taps.length - 1))));
  };

  if (unsupported) {
    return (
      <div className="metronome">
        <span className="muted">{t('metro.unsupported')}</span>
      </div>
    );
  }

  return (
    <div className="metronome" role="group" aria-label={t('metro.label')}>
      <button
        className={`btn primary${running ? ' on' : ''}`}
        aria-pressed={running}
        onClick={() => (running ? stop() : start())}
      >
        {running ? t('metro.stop') : t('metro.start')}
      </button>

      <span className="beats" aria-hidden="true">
        {Array.from({ length: beats }, (_, i) => (
          <span
            key={i}
            className={`dot${i === 0 ? ' first' : ''}${running && beat === i ? ' on' : ''}`}
          />
        ))}
      </span>

      <div className="tool-group" role="group" aria-label={t('metro.tempo')}>
        <button
          className="btn"
          aria-label={t('metro.slower')}
          onClick={() => setBpm((v) => clampBpm(v - 1))}
        >
          −
        </button>
        <button
          className="readout"
          onClick={() => setBpm(DEFAULT_BPM)}
          aria-label={t('metro.reset')}
          title={t('metro.reset')}
        >
          {bpm}
        </button>
        <button
          className="btn"
          aria-label={t('metro.faster')}
          onClick={() => setBpm((v) => clampBpm(v + 1))}
        >
          +
        </button>
        <span className="lbl" aria-hidden="true">
          bpm
        </span>
      </div>

      <input
        type="range"
        min={MIN_BPM}
        max={MAX_BPM}
        value={bpm}
        aria-label={t('metro.tempo')}
        onChange={(e) => setBpm(clampBpm(+e.target.value))}
      />

      <button className="btn" onClick={tap} title={t('metro.tapHint')}>
        {t('metro.tap')}
      </button>

      <button
        className="btn"
        aria-label={t('metro.beats', { count: beats })}
        title={t('metro.beats', { count: beats })}
        onClick={() => setBeats((b) => BEATS[(BEATS.indexOf(b) + 1) % BEATS.length])}
      >
        {beats}/4
      </button>
    </div>
  );
}
