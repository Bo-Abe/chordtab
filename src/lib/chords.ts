/**
 * Théorie musicale : analyse d'accords, transposition, formes de guitare.
 * Module isomorphe (serveur + client), sans dépendance.
 */

export const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const ALIAS: Record<string, string> = { 'E#': 'F', 'B#': 'C', Fb: 'E', Cb: 'B' };
const FR: Record<string, string> = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

const CHORD_RE = /^([A-G][#b]?)([^/\s]*)(?:\/([A-G][#b]?))?$/;

export interface ParsedChord {
  root: string;
  suffix: string;
  bass: string | null;
  raw: string;
}

export function noteIndex(n: string | null | undefined): number {
  if (!n) return -1;
  let name = n.charAt(0).toUpperCase() + n.slice(1);
  if (ALIAS[name]) name = ALIAS[name];
  const i = (SHARP as readonly string[]).indexOf(name);
  return i >= 0 ? i : (FLAT as readonly string[]).indexOf(name);
}

export function noteName(idx: number, flat = false): string {
  const i = ((idx % 12) + 12) % 12;
  return (flat ? FLAT : SHARP)[i];
}

export function toFrench(name: string): string {
  return name.replace(/^([A-G])/, (_m, l: string) => FR[l]);
}

export function parseChord(txt: string | null | undefined): ParsedChord | null {
  if (!txt) return null;
  const m = CHORD_RE.exec(String(txt).trim());
  if (!m) return null;
  if (noteIndex(m[1]) < 0) return null;
  if (m[3] && noteIndex(m[3]) < 0) return null;
  return { root: m[1], suffix: m[2] || '', bass: m[3] || null, raw: String(txt).trim() };
}

export function isChord(txt: string): boolean {
  return parseChord(txt) !== null;
}

export function transposeChord(txt: string, steps: number, flat = false): string {
  const c = parseChord(txt);
  if (!c) return txt;
  let out = noteName(noteIndex(c.root) + steps, flat) + c.suffix;
  if (c.bass) out += '/' + noteName(noteIndex(c.bass) + steps, flat);
  return out;
}

/** Applique transposition, bémols et notation française d'un coup. */
export function displayChord(
  chord: string,
  opts: { transpose?: number; flat?: boolean; french?: boolean } = {}
): string {
  const steps = opts.transpose ?? 0;
  let out = steps || opts.flat ? transposeChord(chord, steps, !!opts.flat) : chord;
  if (opts.french) out = toFrench(out);
  return out;
}

/* ------------------------------------------------------------------ *
 *  Formes de guitare : positions ouvertes + formes mobiles (barrés)
 *  frets : 6 valeurs, corde grave -> aiguë, -1 = corde étouffée
 * ------------------------------------------------------------------ */

export interface ChordShape {
  frets: number[];
  barre: { fret: number; from: number; to: number } | null;
}

const OPEN: Record<string, number[]> = {
  C: [-1, 3, 2, 0, 1, 0],
  C7: [-1, 3, 2, 3, 1, 0],
  Cmaj7: [-1, 3, 2, 0, 0, 0],
  Cadd9: [-1, 3, 2, 0, 3, 0],
  Csus4: [-1, 3, 3, 0, 1, 1],
  D: [-1, -1, 0, 2, 3, 2],
  Dm: [-1, -1, 0, 2, 3, 1],
  D7: [-1, -1, 0, 2, 1, 2],
  Dm7: [-1, -1, 0, 2, 1, 1],
  Dmaj7: [-1, -1, 0, 2, 2, 2],
  Dsus2: [-1, -1, 0, 2, 3, 0],
  Dsus4: [-1, -1, 0, 2, 3, 3],
  E: [0, 2, 2, 1, 0, 0],
  Em: [0, 2, 2, 0, 0, 0],
  E7: [0, 2, 0, 1, 0, 0],
  Em7: [0, 2, 0, 0, 0, 0],
  Emaj7: [0, 2, 1, 1, 0, 0],
  Esus4: [0, 2, 2, 2, 0, 0],
  F: [1, 3, 3, 2, 1, 1],
  Fmaj7: [-1, -1, 3, 2, 1, 0],
  F7: [1, 3, 1, 2, 1, 1],
  G: [3, 2, 0, 0, 0, 3],
  G7: [3, 2, 0, 0, 0, 1],
  Gmaj7: [3, 2, 0, 0, 0, 2],
  Gsus4: [3, 3, 0, 0, 1, 3],
  A: [-1, 0, 2, 2, 2, 0],
  Am: [-1, 0, 2, 2, 1, 0],
  A7: [-1, 0, 2, 0, 2, 0],
  Am7: [-1, 0, 2, 0, 1, 0],
  Amaj7: [-1, 0, 2, 1, 2, 0],
  Asus2: [-1, 0, 2, 2, 0, 0],
  Asus4: [-1, 0, 2, 2, 3, 0],
  B7: [-1, 2, 1, 2, 0, 2],
  Bm: [-1, 2, 4, 4, 3, 2],
  Bm7: [-1, 2, 0, 2, 0, 2],
  Bb: [-1, 1, 3, 3, 3, 1]
};

const SHAPE_E: Record<string, number[]> = {
  '': [0, 2, 2, 1, 0, 0],
  m: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
  maj7: [0, 2, 1, 1, 0, 0],
  '6': [0, 2, 2, 1, 2, 0],
  m6: [0, 2, 2, 0, 2, 0],
  sus4: [0, 2, 2, 2, 0, 0],
  sus2: [0, 2, 4, 4, 0, 0],
  '9': [0, 2, 0, 1, 0, 2],
  m9: [0, 2, 0, 0, 0, 2],
  aug: [0, 3, 2, 1, 1, 0],
  '7sus4': [0, 2, 0, 2, 0, 0]
};

const SHAPE_A: Record<string, number[]> = {
  '': [-1, 0, 2, 2, 2, 0],
  m: [-1, 0, 2, 2, 1, 0],
  '7': [-1, 0, 2, 0, 2, 0],
  m7: [-1, 0, 2, 0, 1, 0],
  maj7: [-1, 0, 2, 1, 2, 0],
  '6': [-1, 0, 2, 2, 2, 2],
  m6: [-1, 0, 2, 2, 1, 2],
  sus4: [-1, 0, 2, 2, 3, 0],
  sus2: [-1, 0, 2, 2, 0, 0],
  '9': [-1, 0, 2, 4, 2, 3],
  m9: [-1, 0, 2, 4, 1, 3],
  add9: [-1, 0, 2, 4, 2, 0],
  dim: [-1, 0, 1, 2, 1, -1],
  dim7: [-1, 0, 1, 2, 1, 2],
  aug: [-1, 0, 3, 2, 2, 1],
  m7b5: [-1, 0, 1, 0, 1, -1],
  '7sus4': [-1, 0, 2, 0, 3, 0]
};

const SUFFIX_ALIAS: Record<string, string> = {
  M: '', maj: '', major: '',
  min: 'm', '-': 'm', mi: 'm',
  M7: 'maj7', Maj7: 'maj7', '7M': 'maj7',
  min7: 'm7', '-7': 'm7',
  dom7: '7',
  sus: 'sus4',
  '+': 'aug', aug5: 'aug', '5+': 'aug',
  o: 'dim', o7: 'dim7',
  'm7-5': 'm7b5', min7b5: 'm7b5',
  add2: 'add9', '2': 'add9',
  '11': '9', '13': '9', m11: 'm9', maj9: 'maj7', '7sus': '7sus4'
};

const E_IDX = noteIndex('E');
const A_IDX = noteIndex('A');

function withBarre(frets: number[]): ChordShape {
  const played = frets.map((f, i) => ({ f, i })).filter((x) => x.f > 0);
  if (!played.length) return { frets: [...frets], barre: null };
  const min = Math.min(...played.map((x) => x.f));
  const at = played.filter((x) => x.f === min).map((x) => x.i);
  if (at.length >= 3 && Math.max(...at) - Math.min(...at) >= 2) {
    return { frets: [...frets], barre: { fret: min, from: Math.min(...at), to: Math.max(...at) } };
  }
  return { frets: [...frets], barre: null };
}

export function getShape(chordTxt: string): ChordShape | null {
  const c = parseChord(chordTxt);
  if (!c) return null;
  const suffix = SUFFIX_ALIAS[c.suffix] ?? c.suffix;
  const key = noteName(noteIndex(c.root), c.root.includes('b')) + suffix;
  if (OPEN[key]) return withBarre(OPEN[key]);
  const alt = noteName(noteIndex(c.root), !c.root.includes('b')) + suffix;
  if (OPEN[alt]) return withBarre(OPEN[alt]);

  const root = noteIndex(c.root);
  const candidates: { frets: number[]; pos: number }[] = [];
  const push = (shape: number[] | undefined, ref: number) => {
    if (!shape) return;
    let f = ((root - ref) % 12 + 12) % 12;
    if (f === 0) f = 12;
    candidates.push({ frets: shape.map((x) => (x < 0 ? -1 : x + f)), pos: f });
  };
  push(SHAPE_E[suffix], E_IDX);
  push(SHAPE_A[suffix], A_IDX);
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.pos - b.pos);
  const best = candidates.find((x) => x.pos <= 7) ?? candidates[0];
  return withBarre(best.frets);
}
