/** Extrait l'identifiant d'une vidéo YouTube depuis une URL ou un ID brut. */
export function parseYouTubeId(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = String(input).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const patterns = [
    /[?&]v=([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /youtube\.com\/embed\/([\w-]{11})/,
    /youtube\.com\/shorts\/([\w-]{11})/,
    /youtube\.com\/live\/([\w-]{11})/
  ];
  for (const p of patterns) {
    const m = p.exec(s);
    if (m) return m[1];
  }
  return null;
}

/** URL canonique stockée en base pour une vidéo. */
export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

/**
 * Identifiant de playlist YouTube depuis une URL (`…?list=PL…`) ou un ID brut.
 * `LL` (favoris), `WL` (à regarder) et `RD` (radio auto) sont refusés : ils ne
 * sont pas lisibles avec une simple clé d'API, autant le dire tout de suite.
 */
export function parseYouTubePlaylistId(input: string | null | undefined): string | null {
  if (!input) return null;
  const s = String(input).trim();
  const candidate = /[?&]list=([A-Za-z0-9_-]+)/.exec(s)?.[1] ?? s;
  if (!/^[A-Za-z0-9_-]{13,42}$/.test(candidate)) return null;
  if (/^(?:LL|WL|RD)/.test(candidate)) return null;
  return candidate;
}

/**
 * YouTube tronque les playlists anonymes bien avant : 50 est la limite
 * observée de `watch_videos`.
 */
export const YT_QUEUE_MAX = 50;

export interface YouTubeQueueLink {
  url: string;
  /** vidéos réellement dans le lien */
  count: number;
  /** vidéos disponibles avant troncature */
  total: number;
}

/**
 * Construit une playlist YouTube anonyme à partir des vidéos d'une file.
 * Aucune API, aucun compte : `watch_videos` crée une liste temporaire.
 * Endpoint non documenté par Google — s'il disparaît, le repli est un embed
 * `…/embed/<id>?playlist=<id>,<id>`.
 */
export function youtubeQueueUrl(
  videoUrls: (string | null | undefined)[],
  max = YT_QUEUE_MAX
): YouTubeQueueLink | null {
  const ids: string[] = [];
  for (const raw of videoUrls) {
    const id = parseYouTubeId(raw);
    // YouTube ignore les doublons : les retirer garde le décompte honnête
    if (id && !ids.includes(id)) ids.push(id);
  }
  if (ids.length === 0) return null;
  const kept = ids.slice(0, Math.max(1, max));
  return {
    url: `https://www.youtube.com/watch_videos?video_ids=${kept.join(',')}`,
    count: kept.length,
    total: ids.length
  };
}
