/* chords.js — theorie musicale, transposition, diagrammes d'accords */
(function (global) {
  'use strict';

  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const ALIAS = { 'E#': 'F', 'B#': 'C', 'Fb': 'E', 'Cb': 'B' };

  // notation francaise (Do Re Mi)
  const FR = { 'C': 'Do', 'D': 'Re', 'E': 'Mi', 'F': 'Fa', 'G': 'Sol', 'A': 'La', 'B': 'Si' };

  const CHORD_RE = /^([A-G][#b]?)([^/\s]*)(?:\/([A-G][#b]?))?$/;

  function noteIndex(n) {
    if (!n) return -1;
    n = n.charAt(0).toUpperCase() + n.slice(1);
    if (ALIAS[n]) n = ALIAS[n];
    let i = SHARP.indexOf(n);
    if (i < 0) i = FLAT.indexOf(n);
    return i;
  }

  function noteName(idx, flat) {
    idx = ((idx % 12) + 12) % 12;
    return (flat ? FLAT : SHARP)[idx];
  }

  function toFrench(name) {
    return String(name).replace(/^([A-G])/, function (m, l) { return FR[l]; });
  }

  /** parse "Am7/G" -> {root:'A', suffix:'m7', bass:'G'} ou null */
  function parseChord(txt) {
    if (!txt) return null;
    const m = CHORD_RE.exec(String(txt).trim());
    if (!m) return null;
    if (noteIndex(m[1]) < 0) return null;
    if (m[3] && noteIndex(m[3]) < 0) return null;
    return { root: m[1], suffix: m[2] || '', bass: m[3] || null, raw: String(txt).trim() };
  }

  function isChord(txt) { return parseChord(txt) !== null; }

  function transposeChord(txt, steps, flat) {
    const c = parseChord(txt);
    if (!c) return txt;
    let out = noteName(noteIndex(c.root) + steps, flat) + c.suffix;
    if (c.bass) out += '/' + noteName(noteIndex(c.bass) + steps, flat);
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  Diagrammes : formes ouvertes + formes mobiles (barres)             *
   *  frets = 6 valeurs, corde grave -> aigue, -1 = corde etouffee (x)   *
   * ------------------------------------------------------------------ */

  const OPEN = {
    'C': [-1, 3, 2, 0, 1, 0],
    'C7': [-1, 3, 2, 3, 1, 0],
    'Cmaj7': [-1, 3, 2, 0, 0, 0],
    'Cadd9': [-1, 3, 2, 0, 3, 0],
    'Csus4': [-1, 3, 3, 0, 1, 1],
    'D': [-1, -1, 0, 2, 3, 2],
    'Dm': [-1, -1, 0, 2, 3, 1],
    'D7': [-1, -1, 0, 2, 1, 2],
    'Dm7': [-1, -1, 0, 2, 1, 1],
    'Dmaj7': [-1, -1, 0, 2, 2, 2],
    'Dsus2': [-1, -1, 0, 2, 3, 0],
    'Dsus4': [-1, -1, 0, 2, 3, 3],
    'E': [0, 2, 2, 1, 0, 0],
    'Em': [0, 2, 2, 0, 0, 0],
    'E7': [0, 2, 0, 1, 0, 0],
    'Em7': [0, 2, 0, 0, 0, 0],
    'Emaj7': [0, 2, 1, 1, 0, 0],
    'Esus4': [0, 2, 2, 2, 0, 0],
    'F': [1, 3, 3, 2, 1, 1],
    'Fmaj7': [-1, -1, 3, 2, 1, 0],
    'F7': [1, 3, 1, 2, 1, 1],
    'G': [3, 2, 0, 0, 0, 3],
    'G7': [3, 2, 0, 0, 0, 1],
    'Gmaj7': [3, 2, 0, 0, 0, 2],
    'Gsus4': [3, 3, 0, 0, 1, 3],
    'A': [-1, 0, 2, 2, 2, 0],
    'Am': [-1, 0, 2, 2, 1, 0],
    'A7': [-1, 0, 2, 0, 2, 0],
    'Am7': [-1, 0, 2, 0, 1, 0],
    'Amaj7': [-1, 0, 2, 1, 2, 0],
    'Asus2': [-1, 0, 2, 2, 0, 0],
    'Asus4': [-1, 0, 2, 2, 3, 0],
    'B7': [-1, 2, 1, 2, 0, 2],
    'Bm': [-1, 2, 4, 4, 3, 2],
    'Bm7': [-1, 2, 0, 2, 0, 2],
    'Bb': [-1, 1, 3, 3, 3, 1]
  };

  // formes mobiles : offsets par rapport a la case de la fondamentale
  const SHAPE_E = { // fondamentale sur corde 6 (Mi grave)
    '': [0, 2, 2, 1, 0, 0],
    'm': [0, 2, 2, 0, 0, 0],
    '7': [0, 2, 0, 1, 0, 0],
    'm7': [0, 2, 0, 0, 0, 0],
    'maj7': [0, 2, 1, 1, 0, 0],
    '6': [0, 2, 2, 1, 2, 0],
    'm6': [0, 2, 2, 0, 2, 0],
    'sus4': [0, 2, 2, 2, 0, 0],
    'sus2': [0, 2, 4, 4, 0, 0],
    '9': [0, 2, 0, 1, 0, 2],
    'm9': [0, 2, 0, 0, 0, 2],
    'aug': [0, 3, 2, 1, 1, 0],
    '7sus4': [0, 2, 0, 2, 0, 0]
  };
  const SHAPE_A = { // fondamentale sur corde 5 (La)
    '': [-1, 0, 2, 2, 2, 0],
    'm': [-1, 0, 2, 2, 1, 0],
    '7': [-1, 0, 2, 0, 2, 0],
    'm7': [-1, 0, 2, 0, 1, 0],
    'maj7': [-1, 0, 2, 1, 2, 0],
    '6': [-1, 0, 2, 2, 2, 2],
    'm6': [-1, 0, 2, 2, 1, 2],
    'sus4': [-1, 0, 2, 2, 3, 0],
    'sus2': [-1, 0, 2, 2, 0, 0],
    '9': [-1, 0, 2, 4, 2, 3],
    'm9': [-1, 0, 2, 4, 1, 3],
    'add9': [-1, 0, 2, 4, 2, 0],
    'dim': [-1, 0, 1, 2, 1, -1],
    'dim7': [-1, 0, 1, 2, 1, 2],
    'aug': [-1, 0, 3, 2, 2, 1],
    'm7b5': [-1, 0, 1, 0, 1, -1],
    '7sus4': [-1, 0, 2, 0, 3, 0]
  };

  const SUFFIX_ALIAS = {
    'M': '', 'maj': '', 'major': '',
    'min': 'm', '-': 'm', 'mi': 'm',
    'M7': 'maj7', 'Maj7': 'maj7', '7M': 'maj7',
    'min7': 'm7', '-7': 'm7',
    'dom7': '7',
    'sus': 'sus4',
    '+': 'aug', 'aug5': 'aug', '5+': 'aug',
    'o': 'dim', 'o7': 'dim7',
    'm7-5': 'm7b5', 'min7b5': 'm7b5',
    'add2': 'add9', '2': 'add9',
    '11': '9', '13': '9', 'm11': 'm9', 'maj9': 'maj7', '7sus': '7sus4'
  };

  function normSuffix(s) {
    return Object.prototype.hasOwnProperty.call(SUFFIX_ALIAS, s) ? SUFFIX_ALIAS[s] : s;
  }

  const E_IDX = noteIndex('E'), A_IDX = noteIndex('A');

  function applyShape(shape, fret) {
    return shape.map(function (f) { return f < 0 ? -1 : f + fret; });
  }

  /** detecte un barre : meme case sur >=3 cordes espacees */
  function withBarre(frets) {
    const played = frets.map(function (f, i) { return { f: f, i: i }; }).filter(function (x) { return x.f > 0; });
    if (!played.length) return { frets: frets.slice(), barre: null };
    const min = Math.min.apply(null, played.map(function (x) { return x.f; }));
    const at = played.filter(function (x) { return x.f === min; }).map(function (x) { return x.i; });
    if (at.length >= 3 && (Math.max.apply(null, at) - Math.min.apply(null, at)) >= 2) {
      return { frets: frets.slice(), barre: { fret: min, from: Math.min.apply(null, at), to: Math.max.apply(null, at) } };
    }
    return { frets: frets.slice(), barre: null };
  }

  /** retourne {frets:[...], barre:{...}|null} ou null si inconnu */
  function getShape(chordTxt) {
    const c = parseChord(chordTxt);
    if (!c) return null;
    const suffix = normSuffix(c.suffix);
    const key = noteName(noteIndex(c.root), c.root.indexOf('b') > -1) + suffix;
    if (OPEN[key]) return withBarre(OPEN[key]);
    const alt = noteName(noteIndex(c.root), c.root.indexOf('b') < 0) + suffix;
    if (OPEN[alt]) return withBarre(OPEN[alt]);

    const root = noteIndex(c.root);
    const candidates = [];
    if (SHAPE_E[suffix]) {
      let f = ((root - E_IDX) % 12 + 12) % 12;
      if (f === 0) f = 12;
      candidates.push({ frets: applyShape(SHAPE_E[suffix], f), pos: f });
    }
    if (SHAPE_A[suffix]) {
      let f = ((root - A_IDX) % 12 + 12) % 12;
      if (f === 0) f = 12;
      candidates.push({ frets: applyShape(SHAPE_A[suffix], f), pos: f });
    }
    if (!candidates.length) return null;
    candidates.sort(function (a, b) { return a.pos - b.pos; });
    const best = candidates.filter(function (x) { return x.pos <= 7; })[0] || candidates[0];
    return withBarre(best.frets);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** SVG du diagramme d'accord. opts: {width} */
  function diagramSVG(chordTxt, opts) {
    opts = opts || {};
    const W = opts.width || 96;
    const shape = getShape(chordTxt);
    const pad = W * 0.16;
    const gw = W - pad * 2;
    const gh = gw * 1.15;
    const top = W * 0.3;
    const stringGap = gw / 5;
    const fretCount = 5;
    const fretGap = gh / fretCount;
    const H = top + gh + W * 0.1;

    let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H +
      '" class="chord-diagram" role="img" aria-label="Accord ' + esc(chordTxt) + '">';
    svg += '<text x="' + (W / 2) + '" y="' + (W * 0.14) + '" text-anchor="middle" class="cd-name">' + esc(chordTxt) + '</text>';

    if (!shape) {
      svg += '<text x="' + (W / 2) + '" y="' + (top + gh / 2) + '" text-anchor="middle" class="cd-muted">?</text></svg>';
      return svg;
    }

    const played = shape.frets.filter(function (f) { return f > 0; });
    const minF = played.length ? Math.min.apply(null, played) : 1;
    const maxF = played.length ? Math.max.apply(null, played) : 1;
    const baseFret = maxF <= 5 ? 1 : minF;

    if (baseFret === 1) {
      svg += '<rect x="' + pad + '" y="' + (top - 3) + '" width="' + gw + '" height="3.4" class="cd-nut"/>';
    } else {
      svg += '<text x="' + (pad - 4) + '" y="' + (top + fretGap * 0.75) + '" text-anchor="end" class="cd-fretnum">' + baseFret + '</text>';
    }
    for (let i = 0; i <= fretCount; i++) {
      const y = top + i * fretGap;
      svg += '<line x1="' + pad + '" y1="' + y + '" x2="' + (pad + gw) + '" y2="' + y + '" class="cd-line"/>';
    }
    for (let s = 0; s < 6; s++) {
      const x = pad + s * stringGap;
      svg += '<line x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="' + (top + gh) + '" class="cd-line"/>';
    }
    if (shape.barre && shape.barre.fret >= baseFret) {
      const y = top + (shape.barre.fret - baseFret + 0.5) * fretGap;
      const x1 = pad + shape.barre.from * stringGap;
      const x2 = pad + shape.barre.to * stringGap;
      svg += '<rect x="' + (x1 - stringGap * 0.28) + '" y="' + (y - stringGap * 0.28) +
        '" width="' + (x2 - x1 + stringGap * 0.56) + '" height="' + (stringGap * 0.56) +
        '" rx="' + (stringGap * 0.28) + '" class="cd-dot"/>';
    }
    shape.frets.forEach(function (f, s) {
      const x = pad + s * stringGap;
      if (f === -1) {
        svg += '<text x="' + x + '" y="' + (top - 6) + '" text-anchor="middle" class="cd-muted">x</text>';
      } else if (f === 0) {
        svg += '<circle cx="' + x + '" cy="' + (top - 9) + '" r="' + (stringGap * 0.2) + '" class="cd-open"/>';
      } else if (f >= baseFret && f < baseFret + fretCount) {
        if (shape.barre && f === shape.barre.fret && s >= shape.barre.from && s <= shape.barre.to) return;
        const y = top + (f - baseFret + 0.5) * fretGap;
        svg += '<circle cx="' + x + '" cy="' + y + '" r="' + (stringGap * 0.3) + '" class="cd-dot"/>';
      }
    });
    svg += '</svg>';
    return svg;
  }

  global.Chords = {
    SHARP: SHARP, FLAT: FLAT, noteIndex: noteIndex, noteName: noteName,
    parseChord: parseChord, isChord: isChord, transposeChord: transposeChord,
    getShape: getShape, diagramSVG: diagramSVG, toFrench: toFrench, esc: esc
  };
})(window);
