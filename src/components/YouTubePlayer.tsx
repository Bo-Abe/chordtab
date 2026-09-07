'use client';

import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { secToTime } from '@/lib/chordpro';
import { useT } from './I18nProvider';

export interface PlayerHandle {
  seek: (sec: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  time: () => number;
}

interface Props {
  videoId: string;
  onTime?: (t: number) => void;
  onEnded?: () => void;
  autoplay?: boolean;
  handleRef?: RefObject<PlayerHandle | null>;
}

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** Largeur du cadre (px) selon la taille choisie. */
const SIZES = { S: 240, M: 360, L: 520 } as const;
type SizeKey = keyof typeof SIZES;

const LS = { pinned: 'ap.video.pinned', size: 'ap.video.size', mini: 'ap.video.mini' };

let apiPromise: Promise<any> | null = null;

function loadApi(): Promise<any> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return apiPromise;
}

function readStored<T extends string | boolean>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return (typeof fallback === 'boolean' ? raw === '1' : raw) as T;
  } catch {
    return fallback;
  }
}

function store(key: string, value: string | boolean) {
  try {
    localStorage.setItem(key, typeof value === 'boolean' ? (value ? '1' : '0') : value);
  } catch {
    /* stockage indisponible : préférence non mémorisée */
  }
}

/** Lecteur YouTube : épinglage, taille, boucle A/B, enchaînement. */
export default function YouTubePlayer({ videoId, onTime, onEnded, autoplay, handleRef }: Props) {
  const t = useT();
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const loopRef = useRef<{ a: number | null; b: number | null; on: boolean }>({ a: null, b: null, on: false });
  const onTimeRef = useRef(onTime);
  const onEndedRef = useRef(onEnded);
  const autoplayRef = useRef(autoplay);
  onTimeRef.current = onTime;
  onEndedRef.current = onEnded;
  autoplayRef.current = autoplay;

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [loop, setLoop] = useState<{ a: number | null; b: number | null; on: boolean }>({ a: null, b: null, on: false });

  const [pinned, setPinned] = useState(false);
  const [size, setSize] = useState<SizeKey>('M');
  const [mini, setMini] = useState(false);

  // préférences d'affichage (localStorage) — après montage pour éviter tout écart SSR
  useEffect(() => {
    setPinned(readStored(LS.pinned, false));
    setMini(readStored(LS.mini, false));
    const s = readStored<string>(LS.size, 'M');
    if (s === 'S' || s === 'M' || s === 'L') setSize(s);
  }, []);

  useImperativeHandle(handleRef, () => ({
    seek: (sec: number) => playerRef.current?.seekTo(Math.max(0, sec), true),
    play: () => playerRef.current?.playVideo(),
    pause: () => playerRef.current?.pauseVideo(),
    toggle: () =>
      playerRef.current?.getPlayerState() === 1
        ? playerRef.current?.pauseVideo()
        : playerRef.current?.playVideo(),
    time: () => playerRef.current?.getCurrentTime?.() ?? 0
  }));

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    loadApi().then((YT) => {
      if (cancelled || !mountRef.current) return;
      playerRef.current = new YT.Player(mountRef.current, {
        videoId,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: () => {
            if (cancelled) return;
            setReady(true);
            if (autoplayRef.current) playerRef.current?.playVideo();
            timer = setInterval(() => {
              const p = playerRef.current;
              if (!p?.getCurrentTime) return;
              const t = p.getCurrentTime();
              const l = loopRef.current;
              if (l.on && l.a != null && l.b != null && t >= l.b) {
                p.seekTo(l.a, true);
                return;
              }
              setNow(t);
              onTimeRef.current?.(t);
            }, 250);
          },
          onStateChange: (e: any) => {
            setPlaying(e.data === 1);
            if (e.data === 0) onEndedRef.current?.();
          }
        }
      });
    });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      playerRef.current?.destroy?.();
      playerRef.current = null;
    };
  }, [videoId]);

  const setLoopPoint = (which: 'a' | 'b') => {
    const t = playerRef.current?.getCurrentTime?.() ?? 0;
    const next = { ...loopRef.current, [which]: t };
    loopRef.current = next;
    setLoop(next);
  };

  const toggleLoop = () => {
    if (loopRef.current.a == null || loopRef.current.b == null) return;
    const next = { ...loopRef.current, on: !loopRef.current.on };
    loopRef.current = next;
    setLoop(next);
  };

  const clearLoop = () => {
    const next = { a: null, b: null, on: false };
    loopRef.current = next;
    setLoop(next);
  };

  const cycleSize = (delta: 1 | -1) => {
    const order: SizeKey[] = ['S', 'M', 'L'];
    const i = order.indexOf(size);
    const nextSize = order[Math.min(order.length - 1, Math.max(0, i + delta))];
    setSize(nextSize);
    store(LS.size, nextSize);
  };

  const frameStyle = pinned ? { width: SIZES[size], maxWidth: '92vw' } : { maxWidth: 640 };

  return (
    <>
      {/* réserve la place quand le lecteur passe en flottant */}
      {pinned && <div className="video-placeholder" aria-hidden="true" />}

      <div className={`video-panel${pinned ? ' pinned' : ''}${mini ? ' mini' : ''}`}>
        <div className="video-frame" style={frameStyle}>
          <div ref={mountRef} />
        </div>

        <div className="video-ctrl">
          <button type="button" className="btn" title={t('viewer.back5')} onClick={() => playerRef.current?.seekTo(Math.max(0, now - 5), true)}>↺ 5s</button>
          <button
            type="button"
            className="btn primary"
            onClick={() => (playing ? playerRef.current?.pauseVideo() : playerRef.current?.playVideo())}
          >
            {playing ? '⏸' : '▶'}
          </button>
          <button type="button" className="btn" title={t('viewer.forward5')} onClick={() => playerRef.current?.seekTo(now + 5, true)}>5s ↻</button>

          {!mini && (
            <label className="ctl">
              {t('viewer.speed')}
              <select
                className="input sm"
                defaultValue="1"
                onChange={(e) => playerRef.current?.setPlaybackRate(parseFloat(e.target.value))}
              >
                <option value="0.5">0.5×</option>
                <option value="0.75">0.75×</option>
                <option value="1">1×</option>
                <option value="1.25">1.25×</option>
                <option value="1.5">1.5×</option>
              </select>
            </label>
          )}

          {!mini && (
            <span className="loop-grp">
              <button type="button" className={`btn${loop.a != null ? ' on' : ''}`} onClick={() => setLoopPoint('a')} title={t('viewer.loopStart')}>
                {loop.a != null ? `A ${secToTime(loop.a)}` : 'A'}
              </button>
              <button type="button" className={`btn${loop.b != null ? ' on' : ''}`} onClick={() => setLoopPoint('b')} title={t('viewer.loopEnd')}>
                {loop.b != null ? `B ${secToTime(loop.b)}` : 'B'}
              </button>
              <button type="button" className={`btn${loop.on ? ' on' : ''}`} onClick={toggleLoop} title={t('viewer.loopToggle')}>⟲</button>
              <button type="button" className="btn" onClick={clearLoop} title={t('viewer.loopClear')}>✕</button>
            </span>
          )}

          <span className="time">{ready ? secToTime(now) : '—'}</span>

          <span className="loop-grp">
            <button
              type="button"
              className={`btn${pinned ? ' on' : ''}`}
              title={pinned ? t('viewer.unpin') : t('viewer.pin')}
              onClick={() => {
                const next = !pinned;
                setPinned(next);
                store(LS.pinned, next);
              }}
            >
              📌
            </button>
            <button type="button" className="btn" title={t('viewer.smaller')} disabled={!pinned || size === 'S'} onClick={() => cycleSize(-1)}>−</button>
            <button type="button" className="btn" title={t('viewer.bigger')} disabled={!pinned || size === 'L'} onClick={() => cycleSize(1)}>+</button>
            <button
              type="button"
              className={`btn${mini ? ' on' : ''}`}
              title={mini ? t('viewer.restore') : t('viewer.minimize')}
              onClick={() => {
                const next = !mini;
                setMini(next);
                store(LS.mini, next);
              }}
            >
              {mini ? '▣' : '▁'}
            </button>
          </span>
        </div>
      </div>
    </>
  );
}
