'use client';

import { useState } from 'react';
import type { ParsedSong } from '@/lib/chordpro';
import { secToTime } from '@/lib/chordpro';
import { displayChord } from '@/lib/chords';
import ChordDiagram from './ChordDiagram';
import { useT } from './I18nProvider';

export interface SheetOptions {
  transpose?: number;
  capo?: number;
  flat?: boolean;
  french?: boolean;
  hideChords?: boolean;
  columns?: boolean;
}

interface Props {
  song: ParsedSong;
  options?: SheetOptions;
  /** section surlignée pendant la lecture de la vidéo (index d'item) */
  activeIndex?: number | null;
  onSeek?: (sec: number) => void;
}

/** Rendu de la partition : accords alignés au-dessus des syllabes. */
export default function Sheet({ song, options = {}, activeIndex = null, onSeek }: Props) {
  const t = useT();
  const [popup, setPopup] = useState<{ chord: string; x: number; y: number } | null>(null);
  const steps = (options.transpose ?? 0) - (options.capo ?? 0);
  const conv = (c: string) =>
    displayChord(c, { transpose: steps, flat: options.flat, french: options.french });

  return (
    <div
      className={`sheet${options.columns ? ' cols' : ''}${options.hideChords ? ' hide-chords' : ''}`}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest('.chip')) setPopup(null);
      }}
    >
      {song.items.map((item, i) => {
        if (item.type === 'empty') return <div className="sp" key={i} />;

        if (item.type === 'tab') return <pre className="tab" key={i}>{item.text}</pre>;

        if (item.type === 'label') {
          return (
            <h3 className={`section${item.chorus ? ' is-chorus' : ''}${activeIndex === i ? ' now' : ''}`} key={i}>
              <span>{item.text}</span>
              {item.time != null && (
                <button type="button" className="ts" onClick={() => onSeek?.(item.time!)} title={t('viewer.seekHere')}>
                  {secToTime(item.time)}
                </button>
              )}
            </h3>
          );
        }

        return (
          <div className={`line${activeIndex === i ? ' now' : ''}`} key={i}>
            {item.parts.map((p, j) => {
              if (!p.chord) {
                return (
                  <span className="u" key={j}>
                    <span className="c" />
                    <span className="l">{p.text}</span>
                  </span>
                );
              }
              const chord = conv(p.chord);
              const tokens = p.text.split(/(\s+)/).filter((s) => s !== '');
              const first = tokens.length ? tokens.shift()! : '';
              const rest = tokens.join('');
              return (
                <span key={j}>
                  <span className="u has-c">
                    <span className="c">
                      <button
                        type="button"
                        className="chip"
                        onClick={(e) => {
                          const r = (e.target as HTMLElement).getBoundingClientRect();
                          setPopup({ chord, x: r.left + window.scrollX, y: r.bottom + window.scrollY + 6 });
                        }}
                      >
                        {chord}
                      </button>
                    </span>
                    <span className="l">{first || ' '}</span>
                  </span>
                  {rest && (
                    <span className="u">
                      <span className="c" />
                      <span className="l">{rest}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        );
      })}

      {popup && (
        <div className="chord-pop" style={{ top: popup.y, left: Math.max(8, popup.x - 20) }}>
          <ChordDiagram chord={popup.chord} width={120} />
        </div>
      )}
    </div>
  );
}
