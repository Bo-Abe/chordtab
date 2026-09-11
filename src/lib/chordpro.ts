/**
 * ChordPro : analyse du texte, conversion du format « accords au-dessus
 * des paroles », et extraction des métadonnées / repères vidéo.
 */

import { isChord, transposeChord } from './chords';

export interface Part {
  chord: string | null;
  text: string;
}

export type Item =
  | { type: 'empty' }
  | { type: 'label'; text: string; time: number | null; chorus?: boolean }
  | { type: 'tab'; text: string }
  | { type: 'line'; parts: Part[]; time: number | null; chordsOnly: boolean };

export interface SongMeta {
  title?: string;
  artist?: string;
  key?: string;
  capo?: string;
  tempo?: string;
  video?: string;
  album?: string;
  year?: string;
}

export interface ParsedSong {
  meta: SongMeta;
  items: Item[];
  chords: string[];
  markers: { time: number; text: string }[];
}

const DIRECTIVES: Record<string, keyof SongMeta> = {
  title: 'title', t: 'title',
  subtitle: 'artist', st: 'artist', artist: 'artist',
  key: 'key', k: 'key',
  capo: 'capo',
  tempo: 'tempo', bpm: 'tempo',
  video: 'video', youtube: 'video', yt: 'video',
  album: 'album',
  year: 'year'
};

export function timeToSec(s: string): number | null {
  if (!s) return null;
  const p = s.trim().split(':').map(Number);
  if (p.some(Number.isNaN)) return null;
  if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
  if (p.length === 2) return p[0] * 60 + p[1];
  return p[0];
}

export function secToTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

/* -------------------- format « accords au-dessus » -------------------- */

export function looksLikeChordLine(line: string): boolean {
  if (!line || !line.trim()) return false;
  if (/[a-z]{4,}/.test(line.replace(/\b(maj|sus|dim|aug|add|min)\b/g, ''))) return false;
  const tokens = line.trim().split(/\s+/);
  if (!tokens.length || tokens.length > 14) return false;
  let ok = 0;
  for (const t of tokens) {
    const clean = t.replace(/^[([]|[)\],]+$/g, '').replace(/\|/g, '');
    if (!clean) continue;
    if (!isChord(clean)) return false;
    ok++;
  }
  return ok > 0;
}

function mergeChordLine(chordLine: string, lyricLine: string): string {
  const marks: { pos: number; chord: string }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(chordLine)) !== null) marks.push({ pos: m.index, chord: m[0] });
  if (!marks.length) return lyricLine;

  let out = '';
  let cursor = 0;
  const lyric = lyricLine ?? '';
  for (const mk of marks) {
    const pos = Math.min(mk.pos, lyric.length);
    if (pos > cursor) out += lyric.slice(cursor, pos);
    else if (out.length && !/\s$/.test(out)) out += ' ';
    out += `[${mk.chord}]`;
    cursor = Math.max(cursor, pos);
  }
  return out + lyric.slice(cursor);
}

/** Convertit « accords au-dessus des paroles » en ChordPro inline. */
export function plainToChordPro(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (looksLikeChordLine(line)) {
      const next = lines[i + 1];
      if (next != null && next.trim() && !looksLikeChordLine(next)) {
        out.push(mergeChordLine(line, next));
        i++;
        continue;
      }
      out.push(line.trim().split(/\s+/).map((t) => `[${t}]`).join(' '));
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

export function hasInlineChords(text: string): boolean {
  return /\[[A-G][^\]]{0,9}\]/.test(text);
}

/** Accepte les deux formats de saisie. */
export function normalize(text: string): string {
  return hasInlineChords(text) ? text : plainToChordPro(text);
}

/* ------------------------------ analyse ------------------------------ */

/**
 * Nombre minimal d'accords entre crochets pour qu'un contenu compte comme
 * une transcription.
 *
 * Le chiffre vient d'une mesure du catalogue, pas d'une intuition : le
 * gabarit « Tablature & lyrics requested » qui remplissait les chansons non
 * transcrites en apportait exactement **8** (`[G] [D] [Em] [C]` puis quatre
 * accords dans les deux lignes d'exemple), et la plus courte transcription
 * réelle en comptait **10**. Les coquilles vides en avaient 0 ou 4.
 *
 * Le seuil sépare donc une demande d'une vraie partition. Il est bas : une
 * chanson réellement transcrite dépasse 10 accords sans effort, même avec
 * trois accords différents répétés.
 */
export const CHORDPRO_MIN = 10;

/**
 * La chanson est-elle vraiment transcrite ?
 *
 * Deux formes acceptées :
 *   · du ChordPro — au moins {@link CHORDPRO_MIN} accords entre crochets ;
 *   · un bloc de tablature explicite, `{sot}` / `{start_of_tab}`.
 *
 * Compter plutôt que détecter est ce qui distingue une partition d'une
 * demande : le gabarit posé sur une chanson vide contient lui aussi des
 * accords d'exemple. Une simple présence de crochets aurait donc annoncé
 * comme transcrites toutes les chansons que personne n'a encore écrites.
 *
 * Cette fonction sert à *montrer* l'état à l'auteur pendant la saisie. La
 * valeur qui compte est la colonne générée `songs.has_tab`, calculée par la
 * base avec la même règle (`0008_has_tab_chordpro.sql`). Les deux doivent
 * rester identiques : les faire diverger ferait mentir le filtre du
 * catalogue.
 */
export function hasTab(text: string): boolean {
  const src = String(text ?? '');
  if (/\{\s*(?:sot|start_of_tab)\s*\}/i.test(src)) return true;
  return (src.match(/\[[A-G][^\]]{0,9}\]/g) ?? []).length >= CHORDPRO_MIN;
}

export function parse(text: string): ParsedSong {
  const meta: SongMeta = {};
  const items: Item[] = [];
  const chords: string[] = [];
  const markers: { time: number; text: string }[] = [];
  let inTab = false;
  let pendingTime: number | null = null;

  for (const raw of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const dir = /^\s*\{\s*([^:}]+?)\s*(?::\s*([\s\S]*?))?\s*\}\s*$/.exec(line);

    if (dir) {
      const name = dir[1].toLowerCase().trim();
      const val = (dir[2] || '').trim();
      if (name === 'start_of_tab' || name === 'sot') { inTab = true; continue; }
      if (name === 'end_of_tab' || name === 'eot') { inTab = false; continue; }
      if (name === 'start_of_chorus' || name === 'soc') {
        items.push({ type: 'label', text: val || 'Refrain', time: pendingTime, chorus: true });
        if (pendingTime != null) markers.push({ time: pendingTime, text: val || 'Refrain' });
        pendingTime = null;
        continue;
      }
      if (name === 'end_of_chorus' || name === 'eoc') { items.push({ type: 'empty' }); continue; }
      if (name === 'comment' || name === 'c' || name === 'section' || name === 'part') {
        items.push({ type: 'label', text: val, time: pendingTime });
        if (pendingTime != null) markers.push({ time: pendingTime, text: val });
        pendingTime = null;
        continue;
      }
      if (name === 'time' || name === 'ts') { pendingTime = timeToSec(val); continue; }
      const key = DIRECTIVES[name];
      if (key) meta[key] = val;
      continue;
    }

    if (inTab || /^\s*[eEBGDA]\||^\s*\|[-0-9]/.test(line)) {
      items.push({ type: 'tab', text: line });
      continue;
    }
    if (!line.trim()) { items.push({ type: 'empty' }); continue; }

    const lbl = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (lbl && !isChord(lbl[1])) {
      items.push({ type: 'label', text: lbl[1], time: pendingTime });
      if (pendingTime != null) markers.push({ time: pendingTime, text: lbl[1] });
      pendingTime = null;
      continue;
    }
    const hash = /^\s*#\s*(.+)$/.exec(line);
    if (hash) {
      items.push({ type: 'label', text: hash[1].trim(), time: pendingTime });
      if (pendingTime != null) markers.push({ time: pendingTime, text: hash[1].trim() });
      pendingTime = null;
      continue;
    }

    // paroles + accords inline
    const parts: Part[] = [];
    const re = /\[([^\]]*)\]/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let found = false;
    while ((m = re.exec(line)) !== null) {
      const before = line.slice(last, m.index);
      if (before) parts.push({ chord: null, text: before });
      const ch = m[1].trim();
      parts.push({ chord: ch, text: '' });
      if (ch && !chords.includes(ch)) chords.push(ch);
      last = m.index + m[0].length;
      found = true;
    }
    const tail = line.slice(last);
    if (found) {
      if (tail) parts[parts.length - 1].text = tail;
    } else {
      parts.push({ chord: null, text: line });
    }

    const merged: Part[] = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const next = parts[i + 1];
      if (p.chord !== null && !p.text && next && next.chord === null) {
        p.text = next.text;
        i++;
      }
      merged.push(p);
    }

    items.push({
      type: 'line',
      parts: merged,
      chordsOnly: merged.every((p) => p.chord !== null && !p.text.trim()),
      time: pendingTime
    });
    pendingTime = null;
  }

  markers.sort((a, b) => a.time - b.time);
  return { meta, items, chords, markers };
}

/** Liste des accords utilisés, après transposition/capo. */
export function uniqueChords(
  song: ParsedSong,
  opts: { transpose?: number; capo?: number; flat?: boolean } = {}
): string[] {
  const steps = (opts.transpose ?? 0) - (opts.capo ?? 0);
  const out: string[] = [];
  for (const ch of song.chords) {
    const t = steps || opts.flat ? transposeChord(ch, steps, !!opts.flat) : ch;
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

/** Texte brut des paroles, pour l'indexation et les extraits. */
export function plainLyrics(song: ParsedSong): string {
  return song.items
    .map((it) => (it.type === 'line' ? it.parts.map((p) => p.text).join('') : ''))
    .filter((l) => l.trim())
    .join('\n');
}
