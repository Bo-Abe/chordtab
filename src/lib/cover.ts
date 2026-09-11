/**
 * Image illustrative d'une chanson, par ordre de préférence :
 *   1. image envoyée par l'auteur (`cover_url`)
 *   2. miniature de la vidéo YouTube associée
 *   3. image générée à partir du titre (route SVG déterministe)
 */

import { parseYouTubeId } from './youtube';

export type CoverKind = 'custom' | 'youtube' | 'generated';

export interface Cover {
  kind: CoverKind;
  src: string;
  /** vignette 16/9 basse résolution, pour les listes */
  thumb: string;
}

/** `hqdefault` existe pour toutes les vidéos, contrairement à `maxresdefault`. */
export function youtubeThumb(videoUrl: string | null | undefined, quality: 'hq' | 'mq' | 'max' = 'hq') {
  const id = parseYouTubeId(videoUrl);
  if (!id) return null;
  const file = quality === 'max' ? 'maxresdefault' : quality === 'mq' ? 'mqdefault' : 'hqdefault';
  return `https://i.ytimg.com/vi/${id}/${file}.jpg`;
}

export function resolveCover(song: {
  slug: string;
  cover_url?: string | null;
  video_url?: string | null;
}): Cover {
  if (song.cover_url) {
    return { kind: 'custom', src: song.cover_url, thumb: song.cover_url };
  }
  const yt = youtubeThumb(song.video_url, 'hq');
  if (yt) {
    return { kind: 'youtube', src: yt, thumb: youtubeThumb(song.video_url, 'mq')! };
  }
  // route neutre, hors arbre linguistique : une image n'a pas de langue
  const generated = `/chansons/${encodeURIComponent(song.slug)}/cover`;
  return { kind: 'generated', src: generated, thumb: generated };
}

/** Teinte stable dérivée du texte : deux titres différents donnent deux couleurs. */
export function hueFrom(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) % 360000;
  }
  return h % 360;
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!
  );
}

/** Découpe un titre en lignes courtes pour le rendu SVG. */
function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = candidate;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    const consumed = lines.join(' ').length;
    if (consumed < text.trim().length) lines[maxLines - 1] = last.replace(/\s*\S*$/, '') + '…';
  }
  return lines;
}

/**
 * Génère l'image de secours : dégradé coloré dérivé du titre, manche de
 * guitare stylisé, titre et artiste. Format 1200×630 (aussi utilisé en
 * image Open Graph).
 */
export function coverSVG(title: string, artist?: string | null): string {
  const W = 1200;
  const H = 630;
  const hue = hueFrom(`${title}|${artist ?? ''}`);
  const hue2 = (hue + 42) % 360;
  const lines = wrap(title || 'Sans titre', 22, 3);
  const fontSize = lines.length >= 3 ? 74 : lines.length === 2 ? 88 : 104;
  const blockHeight = lines.length * fontSize * 1.16;
  const startY = H / 2 - blockHeight / 2 + fontSize * 0.85;

  const strings = Array.from({ length: 6 }, (_, i) => {
    const y = 96 + i * 88;
    return `<line x1="740" y1="${y}" x2="${W}" y2="${y}" stroke="#fff" stroke-opacity="0.16" stroke-width="${1 + i * 0.6}"/>`;
  }).join('');

  const frets = Array.from({ length: 5 }, (_, i) => {
    const x = 800 + i * 92;
    return `<line x1="${x}" y1="80" x2="${x}" y2="${96 + 5 * 88}" stroke="#fff" stroke-opacity="0.1" stroke-width="6"/>`;
  }).join('');

  const dots = [
    [846, 184],
    [938, 360],
    [1030, 272]
  ]
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="17" fill="#fff" fill-opacity="0.22"/>`)
    .join('');

  const titleLines = lines
    .map(
      (l, i) =>
        `<text x="80" y="${startY + i * fontSize * 1.16}" font-size="${fontSize}" font-weight="700" fill="#fff">${escapeXml(l)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 62% 32%)"/>
      <stop offset="1" stop-color="hsl(${hue2} 58% 14%)"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">
    ${strings}${frets}${dots}
    ${titleLines}
    ${artist ? `<text x="80" y="${startY + lines.length * fontSize * 1.16 + 14}" font-size="40" fill="#fff" fill-opacity="0.78">${escapeXml(artist)}</text>` : ''}
    <text x="80" y="${H - 54}" font-size="30" fill="#fff" fill-opacity="0.6">ChordGuiTab</text>
  </g>
</svg>`;
}
