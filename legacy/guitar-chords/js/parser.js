/* parser.js — ChordPro : analyse, conversion texte brut, rendu HTML */
(function (global) {
  'use strict';

  const C = global.Chords;

  const DIRECTIVES = {
    title: 'title', t: 'title',
    subtitle: 'artist', st: 'artist', artist: 'artist',
    key: 'key', k: 'key',
    capo: 'capo',
    tempo: 'tempo', bpm: 'tempo',
    video: 'video', youtube: 'video', yt: 'video',
    album: 'album', year: 'year'
  };

  function timeToSec(s) {
    if (!s) return null;
    const p = String(s).trim().split(':').map(Number);
    if (p.some(isNaN)) return null;
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    if (p.length === 2) return p[0] * 60 + p[1];
    return p[0];
  }

  function secToTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ---------- detection / conversion du format "accords au-dessus" ---------- */

  function looksLikeChordLine(line) {
    if (!line || !line.trim()) return false;
    if (/[a-z]{4,}/.test(line.replace(/\b(maj|sus|dim|aug|add|min)\b/g, ''))) return false;
    const tokens = line.trim().split(/\s+/);
    if (!tokens.length || tokens.length > 14) return false;
    let ok = 0;
    for (const t of tokens) {
      const clean = t.replace(/^[(\[]|[)\]],?$/g, '').replace(/[|]/g, '');
      if (!clean) continue;
      if (C.isChord(clean)) ok++; else return false;
    }
    return ok > 0;
  }

  /** fusionne "ligne d'accords + ligne de paroles" en ChordPro inline */
  function mergeChordLine(chordLine, lyricLine) {
    const marks = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(chordLine)) !== null) marks.push({ pos: m.index, chord: m[0] });
    if (!marks.length) return lyricLine;
    let out = '', cursor = 0;
    const lyric = lyricLine == null ? '' : lyricLine;
    for (const mk of marks) {
      const pos = Math.min(mk.pos, lyric.length);
      if (pos > cursor) out += lyric.slice(cursor, pos);
      else if (out.length && !/\s$/.test(out) && pos <= cursor) out += ' ';
      out += '[' + mk.chord + ']';
      cursor = Math.max(cursor, pos);
    }
    out += lyric.slice(cursor);
    return out;
  }

  /** texte "accords au-dessus des paroles" -> ChordPro */
  function plainToChordPro(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (looksLikeChordLine(line)) {
        const next = lines[i + 1];
        if (next != null && next.trim() && !looksLikeChordLine(next)) {
          out.push(mergeChordLine(line, next));
          i++;
          continue;
        }
        out.push(line.trim().split(/\s+/).map(function (t) { return '[' + t + ']'; }).join(' '));
        continue;
      }
      out.push(line);
    }
    return out.join('\n');
  }

  function hasInlineChords(text) { return /\[[A-G][^\]]{0,9}\]/.test(text); }

  /** convertit si necessaire (accepte les deux formats) */
  function normalize(text) {
    return hasInlineChords(text) ? text : plainToChordPro(text);
  }

  /* ------------------------------ analyse ------------------------------ */

  /**
   * @returns {{meta:Object, items:Array, chords:Array, markers:Array}}
   */
  function parse(text) {
    const meta = {};
    const items = [];
    const chordSet = [];
    const markers = [];
    let inTab = false;
    let pendingTime = null;
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');

    lines.forEach(function (raw) {
      const line = raw.replace(/\s+$/, '');
      const dir = /^\s*\{\s*([^:}]+?)\s*(?::\s*([\s\S]*?))?\s*\}\s*$/.exec(line);
      if (dir) {
        const name = dir[1].toLowerCase().trim();
        const val = (dir[2] || '').trim();
        if (name === 'start_of_tab' || name === 'sot') { inTab = true; return; }
        if (name === 'end_of_tab' || name === 'eot') { inTab = false; return; }
        if (name === 'start_of_chorus' || name === 'soc') {
          items.push({ type: 'label', text: val || 'Refrain', time: pendingTime, chorus: true });
          pendingTime = null; return;
        }
        if (name === 'end_of_chorus' || name === 'eoc') { items.push({ type: 'empty' }); return; }
        if (name === 'comment' || name === 'c' || name === 'section' || name === 'part') {
          items.push({ type: 'label', text: val, time: pendingTime });
          if (pendingTime != null) markers.push({ time: pendingTime, text: val });
          pendingTime = null; return;
        }
        if (name === 'time' || name === 'ts') { pendingTime = timeToSec(val); return; }
        if (DIRECTIVES[name]) { meta[DIRECTIVES[name]] = val; return; }
        return; // directive inconnue : ignoree
      }

      if (inTab || /^\s*(?:[eEBGDAa]\|)|^\s*\|[-0-9]/.test(line)) {
        items.push({ type: 'tab', text: line });
        return;
      }
      if (!line.trim()) { items.push({ type: 'empty' }); return; }

      // etiquette de section : ligne entiere entre crochets et pas un accord
      const lbl = /^\s*\[([^\]]+)\]\s*$/.exec(line);
      if (lbl && !C.isChord(lbl[1])) {
        items.push({ type: 'label', text: lbl[1], time: pendingTime });
        if (pendingTime != null) markers.push({ time: pendingTime, text: lbl[1] });
        pendingTime = null;
        return;
      }
      const hash = /^\s*#\s*(.+)$/.exec(line);
      if (hash) {
        items.push({ type: 'label', text: hash[1].trim(), time: pendingTime });
        if (pendingTime != null) markers.push({ time: pendingTime, text: hash[1].trim() });
        pendingTime = null;
        return;
      }

      // ligne paroles + accords
      const parts = [];
      const re = /\[([^\]]*)\]/g;
      let last = 0, m, found = false;
      while ((m = re.exec(line)) !== null) {
        const before = line.slice(last, m.index);
        if (before) parts.push({ chord: null, text: before });
        parts.push({ chord: m[1].trim(), text: '' });
        if (m[1].trim() && chordSet.indexOf(m[1].trim()) < 0) chordSet.push(m[1].trim());
        last = m.index + m[0].length;
        found = true;
      }
      const tail = line.slice(last);
      if (found) {
        if (tail) parts[parts.length - 1].text = tail;
      } else {
        parts.push({ chord: null, text: line });
      }
      // recolle le texte apres chaque accord
      const merged = [];
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.chord !== null && !p.text && parts[i + 1] && parts[i + 1].chord === null) {
          p.text = parts[i + 1].text;
          i++;
        }
        merged.push(p);
      }
      items.push({
        type: 'line',
        parts: merged,
        chordsOnly: merged.every(function (p) { return p.chord !== null && !p.text.trim(); }),
        time: pendingTime
      });
      if (pendingTime != null) markers.push({ time: pendingTime, text: '' });
      pendingTime = null;
    });

    markers.sort(function (a, b) { return a.time - b.time; });
    return { meta: meta, items: items, chords: chordSet, markers: markers };
  }

  /* ------------------------------- rendu ------------------------------- */

  /**
   * @param {Object} song resultat de parse()
   * @param {Object} o {transpose, capo, flat, french, showChords}
   */
  function render(song, o) {
    o = o || {};
    const steps = (o.transpose || 0) - (o.capo || 0);
    const conv = function (ch) {
      if (!ch) return ch;
      let t = steps ? C.transposeChord(ch, steps, !!o.flat) : ch;
      if (o.flat && !steps) t = C.transposeChord(ch, 0, true);
      return o.french ? C.toFrench(t) : t;
    };

    let html = '';
    let lineIdx = 0;
    song.items.forEach(function (it) {
      if (it.type === 'empty') { html += '<div class="sp"></div>'; return; }
      if (it.type === 'label') {
        html += '<h3 class="section' + (it.chorus ? ' is-chorus' : '') + '"' +
          (it.time != null ? ' data-time="' + it.time + '"' : '') + '>' +
          '<span>' + C.esc(it.text) + '</span>' +
          (it.time != null ? '<button class="ts" data-seek="' + it.time + '" title="Aller a ce moment de la video">' + secToTime(it.time) + '</button>' : '') +
          '</h3>';
        return;
      }
      if (it.type === 'tab') {
        html += '<pre class="tab">' + C.esc(it.text) + '</pre>';
        return;
      }
      let row = '<div class="line" data-i="' + (lineIdx++) + '"' + (it.time != null ? ' data-time="' + it.time + '"' : '') + '>';
      it.parts.forEach(function (p) {
        const chord = p.chord ? conv(p.chord) : null;
        const text = p.text || '';
        if (!chord) {
          row += '<span class="u"><span class="c"></span><span class="l">' + C.esc(text).replace(/ /g, '&nbsp;') + '</span></span>';
          return;
        }
        // le premier mot porte l'accord, les suivants sont des unites simples
        const tokens = text.split(/(\s+)/).filter(function (s) { return s !== ''; });
        const first = tokens.length ? tokens.shift() : '';
        row += '<span class="u has-c"><span class="c"><button class="chip" data-chord="' + C.esc(chord) + '">' +
          C.esc(chord) + '</button></span><span class="l">' +
          (first ? C.esc(first).replace(/ /g, '&nbsp;') : '&nbsp;') + '</span></span>';
        let buf = '';
        tokens.forEach(function (tk) { buf += tk; });
        if (buf) row += '<span class="u"><span class="c"></span><span class="l">' + C.esc(buf).replace(/ /g, '&nbsp;') + '</span></span>';
      });
      row += '</div>';
      html += row;
    });
    return html;
  }

  function uniqueChords(song, o) {
    o = o || {};
    const steps = (o.transpose || 0) - (o.capo || 0);
    const seen = [];
    song.chords.forEach(function (ch) {
      const t = steps || o.flat ? C.transposeChord(ch, steps, !!o.flat) : ch;
      if (seen.indexOf(t) < 0) seen.push(t);
    });
    return seen;
  }

  global.SongParser = {
    parse: parse,
    render: render,
    normalize: normalize,
    plainToChordPro: plainToChordPro,
    hasInlineChords: hasInlineChords,
    uniqueChords: uniqueChords,
    timeToSec: timeToSec,
    secToTime: secToTime
  };
})(window);
