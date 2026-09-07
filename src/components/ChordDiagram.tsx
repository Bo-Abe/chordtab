import { getShape } from '@/lib/chords';

/** Diagramme de manche en SVG, généré depuis la forme de l'accord. */
export default function ChordDiagram({ chord, width = 96 }: { chord: string; width?: number }) {
  const shape = getShape(chord);
  const pad = width * 0.16;
  const gw = width - pad * 2;
  const gh = gw * 1.15;
  const top = width * 0.3;
  const stringGap = gw / 5;
  const fretCount = 5;
  const fretGap = gh / fretCount;
  const height = top + gh + width * 0.1;

  if (!shape) {
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="chord-diagram" role="img" aria-label={`Accord ${chord}`}>
        <text x={width / 2} y={width * 0.14} textAnchor="middle" className="cd-name">{chord}</text>
        <text x={width / 2} y={top + gh / 2} textAnchor="middle" className="cd-muted">?</text>
      </svg>
    );
  }

  const played = shape.frets.filter((f) => f > 0);
  const minF = played.length ? Math.min(...played) : 1;
  const maxF = played.length ? Math.max(...played) : 1;
  const baseFret = maxF <= 5 ? 1 : minF;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chord-diagram" role="img" aria-label={`Accord ${chord}`}>
      <text x={width / 2} y={width * 0.14} textAnchor="middle" className="cd-name">{chord}</text>

      {baseFret === 1 ? (
        <rect x={pad} y={top - 3} width={gw} height={3.4} className="cd-nut" />
      ) : (
        <text x={pad - 4} y={top + fretGap * 0.75} textAnchor="end" className="cd-fretnum">{baseFret}</text>
      )}

      {Array.from({ length: fretCount + 1 }, (_, i) => (
        <line key={`f${i}`} x1={pad} y1={top + i * fretGap} x2={pad + gw} y2={top + i * fretGap} className="cd-line" />
      ))}
      {Array.from({ length: 6 }, (_, s) => (
        <line key={`s${s}`} x1={pad + s * stringGap} y1={top} x2={pad + s * stringGap} y2={top + gh} className="cd-line" />
      ))}

      {shape.barre && shape.barre.fret >= baseFret && (
        <rect
          x={pad + shape.barre.from * stringGap - stringGap * 0.28}
          y={top + (shape.barre.fret - baseFret + 0.5) * fretGap - stringGap * 0.28}
          width={(shape.barre.to - shape.barre.from) * stringGap + stringGap * 0.56}
          height={stringGap * 0.56}
          rx={stringGap * 0.28}
          className="cd-dot"
        />
      )}

      {shape.frets.map((f, s) => {
        const x = pad + s * stringGap;
        if (f === -1) {
          return <text key={s} x={x} y={top - 6} textAnchor="middle" className="cd-muted">x</text>;
        }
        if (f === 0) {
          return <circle key={s} cx={x} cy={top - 9} r={stringGap * 0.2} className="cd-open" />;
        }
        if (f < baseFret || f >= baseFret + fretCount) return null;
        if (shape.barre && f === shape.barre.fret && s >= shape.barre.from && s <= shape.barre.to) return null;
        return (
          <circle key={s} cx={x} cy={top + (f - baseFret + 0.5) * fretGap} r={stringGap * 0.3} className="cd-dot" />
        );
      })}
    </svg>
  );
}
