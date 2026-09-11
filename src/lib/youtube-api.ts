/**
 * Accès à l'API YouTube Data v3 — **serveur uniquement**.
 *
 * La clé vit dans `YOUTUBE_API_KEY`, jamais dans une variable `NEXT_PUBLIC_*` :
 * elle serait sinon inlinée dans le bundle du navigateur et utilisable par
 * n'importe qui sur notre quota. Ce module ne doit être importé que depuis un
 * Server Component ou une Server Action.
 */

import { parseYouTubeId, parseYouTubePlaylistId } from './youtube';

const API = 'https://www.googleapis.com/youtube/v3';

/** 50 items par page ; 4 pages suffisent largement et bornent le quota. */
const PAGE_SIZE = 50;
const MAX_PAGES = 4;

/** Plafond dur d'un import, aussi appliqué côté écriture. */
export const IMPORT_MAX = PAGE_SIZE * MAX_PAGES;

export interface YouTubeVideo {
  videoId: string;
  /** titre YouTube brut, avant nettoyage */
  rawTitle: string;
  /** chaîne propriétaire de la vidéo, utile comme artiste de secours */
  channel: string;
}

export interface YouTubePlaylist {
  id: string;
  name: string;
  videos: YouTubeVideo[];
  /** vrai si la playlist dépasse `IMPORT_MAX` */
  truncated: boolean;
}

/** Codes d'erreur traduits côté appelant, pour ne rien renvoyer de brut. */
export type YouTubeError =
  | 'notConfigured'
  | 'badPlaylist'
  /** ni playlist ni vidéo reconnaissable dans ce qui a été collé */
  | 'badLink'
  | 'notFound'
  | 'quota'
  | 'forbidden'
  | 'api';

export type YouTubeFetch =
  | { ok: true; playlist: YouTubePlaylist }
  | { ok: false; reason: YouTubeError };

export type YouTubeVideoFetch =
  | { ok: true; video: YouTubeVideo }
  | { ok: false; reason: YouTubeError };

/**
 * Ce qu'un lien collé a donné : une playlist entière, ou une seule vidéo.
 * Les deux cas descendent dans le même écran de relecture, donc la même forme.
 */
export interface ImportSource {
  kind: 'playlist' | 'video';
  /** nom de la playlist ; chaîne vide pour une vidéo seule */
  name: string;
  videos: YouTubeVideo[];
  truncated: boolean;
}

export type SourceFetch =
  | { ok: true; source: ImportSource }
  | { ok: false; reason: YouTubeError };

/** Clé d'API si elle est présente et plausible, sinon null. */
export function youtubeApiKey(): string | null {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) return null;
  return /^[A-Za-z0-9_-]{30,60}$/.test(key) ? key : null;
}

export function youtubeConfigured(): boolean {
  return youtubeApiKey() !== null;
}

/** Traduit une réponse d'erreur Google en code interne. */
function classify(status: number, body: unknown): YouTubeError {
  const reason =
    (body as { error?: { errors?: { reason?: string }[] } })?.error?.errors?.[0]?.reason ?? '';
  if (reason === 'quotaExceeded' || reason === 'rateLimitExceeded') return 'quota';
  if (reason === 'playlistNotFound' || status === 404) return 'notFound';
  if (status === 403) return 'forbidden';
  if (status === 400) return 'badPlaylist';
  return 'api';
}

async function get(path: string, params: Record<string, string>): Promise<unknown> {
  const qs = new URLSearchParams(params);
  const res = await fetch(`${API}/${path}?${qs}`, { cache: 'no-store' });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // le détail reste dans les logs serveur : il peut contenir l'URL, donc la clé
    console.error('[youtube] %s %d %o', path, res.status, body);
    throw classify(res.status, body);
  }
  return body;
}

/**
 * Charge le nom et les vidéos d'une playlist publique (ou non répertoriée).
 * Les vidéos supprimées ou passées en privé sont retirées : leur snippet ne
 * contient plus ni titre ni chaîne exploitable.
 */
export async function fetchPlaylist(input: string): Promise<YouTubeFetch> {
  const key = youtubeApiKey();
  if (!key) return { ok: false, reason: 'notConfigured' };

  const id = parseYouTubePlaylistId(input);
  if (!id) return { ok: false, reason: 'badPlaylist' };

  try {
    const meta = (await get('playlists', { part: 'snippet', id, key, maxResults: '1' })) as {
      items?: { snippet?: { title?: string } }[];
    };
    const head = meta.items?.[0];
    if (!head) return { ok: false, reason: 'notFound' };

    const videos: YouTubeVideo[] = [];
    let pageToken: string | undefined;
    let pages = 0;
    let more = false;

    do {
      const page = (await get('playlistItems', {
        part: 'snippet,status',
        playlistId: id,
        maxResults: String(PAGE_SIZE),
        key,
        ...(pageToken ? { pageToken } : {})
      })) as {
        nextPageToken?: string;
        items?: {
          snippet?: {
            title?: string;
            videoOwnerChannelTitle?: string;
            resourceId?: { videoId?: string };
          };
          status?: { privacyStatus?: string };
        }[];
      };

      for (const item of page.items ?? []) {
        const videoId = item.snippet?.resourceId?.videoId;
        const rawTitle = item.snippet?.title ?? '';
        const privacy = item.status?.privacyStatus;
        if (!videoId || !/^[\w-]{11}$/.test(videoId)) continue;
        if (privacy === 'private' || privacy === 'privacyStatusUnspecified') continue;
        if (rawTitle === 'Deleted video' || rawTitle === 'Private video') continue;
        videos.push({
          videoId,
          rawTitle,
          channel: item.snippet?.videoOwnerChannelTitle ?? ''
        });
      }

      pageToken = page.nextPageToken;
      pages += 1;
      more = Boolean(pageToken);
    } while (pageToken && pages < MAX_PAGES);

    return {
      ok: true,
      playlist: {
        id,
        name: head.snippet?.title?.trim() || id,
        videos: videos.slice(0, IMPORT_MAX),
        truncated: more || videos.length > IMPORT_MAX
      }
    };
  } catch (reason) {
    if (typeof reason === 'string') return { ok: false, reason: reason as YouTubeError };
    console.error('[youtube] échec réseau %o', reason);
    return { ok: false, reason: 'api' };
  }
}

/**
 * Charge une seule vidéo. Un coût d'un point de quota, contre deux appels
 * minimum pour une playlist : l'admin qui n'a qu'une chanson à ajouter n'a pas
 * à fabriquer une playlist pour y arriver.
 *
 * Une vidéo privée ou supprimée est traitée comme introuvable : son snippet
 * n'existe pas pour une simple clé d'API, et distinguer les deux cas
 * n'apporterait rien à l'écran d'import.
 */
export async function fetchVideo(input: string): Promise<YouTubeVideoFetch> {
  const key = youtubeApiKey();
  if (!key) return { ok: false, reason: 'notConfigured' };

  const id = parseYouTubeId(input);
  if (!id) return { ok: false, reason: 'badLink' };

  try {
    const body = (await get('videos', { part: 'snippet,status', id, key, maxResults: '1' })) as {
      items?: {
        snippet?: { title?: string; channelTitle?: string };
        status?: { privacyStatus?: string };
      }[];
    };
    const item = body.items?.[0];
    // l'API répond 200 avec `items: []` pour un identifiant inconnu
    if (!item) return { ok: false, reason: 'notFound' };
    if (item.status?.privacyStatus === 'private') return { ok: false, reason: 'notFound' };

    return {
      ok: true,
      video: {
        videoId: id,
        rawTitle: item.snippet?.title ?? '',
        // sur l'endpoint `videos` la chaîne s'appelle `channelTitle`, pas
        // `videoOwnerChannelTitle` comme dans `playlistItems`
        channel: item.snippet?.channelTitle ?? ''
      }
    };
  } catch (reason) {
    if (typeof reason === 'string') return { ok: false, reason: reason as YouTubeError };
    console.error('[youtube] échec réseau %o', reason);
    return { ok: false, reason: 'api' };
  }
}

/**
 * Résout un lien collé, playlist ou vidéo, sans que l'admin ait à le dire.
 *
 * Une page « watch » ouverte depuis une playlist porte les deux paramètres
 * (`?v=…&list=…`) : la playlist gagne, c'est ce que l'admin avait sous les yeux
 * quand il a copié l'adresse. Pour n'importer que la vidéo dans ce cas, il
 * suffit de coller `https://youtu.be/<id>`, ou l'identifiant seul.
 *
 * Effet de bord utile : une adresse de radio automatique (`&list=RD…`) est
 * refusée côté playlist, donc retombe sur la vidéo — qui, elle, s'importe.
 */
export async function fetchImportSource(input: string): Promise<SourceFetch> {
  if (parseYouTubePlaylistId(input)) {
    const res = await fetchPlaylist(input);
    if (!res.ok) return res;
    return {
      ok: true,
      source: {
        kind: 'playlist',
        name: res.playlist.name,
        videos: res.playlist.videos,
        truncated: res.playlist.truncated
      }
    };
  }

  const res = await fetchVideo(input);
  if (!res.ok) return res;
  return {
    ok: true,
    source: { kind: 'video', name: '', videos: [res.video], truncated: false }
  };
}

// ------------------------------------------------------------ nettoyage titre

/**
 * Mentions qui n'apportent rien au titre d'une chanson. `Live`, `Acoustic`,
 * `Demo` en sont volontairement absents : ce sont des versions différentes,
 * l'information compte.
 */
const NOISE =
  /^(?:official(?:\s*(?:music|hd|4k))?\s*(?:video|audio|visuali[sz]er|lyric\s*video)?|clip\s*officiel|vid[eé]o\s*officielle|audio(?:\s*officiel)?|lyrics?|lyrics?\s*video|with\s*lyrics|paroles|hd|hq|full\s*hd|4k|8k|\d{3,4}p|remaster(?:ed)?(?:\s*\d{4})?|mv|m\/v|pv|explicit|clean|uncensored|free\s*download|download|new|hq\s*audio|sub\s*espa[nñ]ol|legendado)$/i;

/**
 * Bruit tolérable en fin de titre sans aucun séparateur (« … Get Lucky 4K »).
 * Volontairement plus étroit que `NOISE` : un mot isolé peut être le titre.
 */
const BARE_NOISE =
  /^(?:hd|hq|4k|8k|full\s*hd|\d{3,4}p|mv|m\/v|pv|remaster(?:ed)?(?:\s*\d{4})?|explicit|official|officiel)$/i;

/**
 * Retire les mentions de bruit : groupes parenthésés, segments après un tiret,
 * puis mots de qualité collés en fin. Appliqué en boucle car les titres en
 * empilent plusieurs (« … [Official Audio] (HD) 4K »).
 */
function stripNoise(input: string): string {
  let out = input;
  // groupes entre parenthèses / crochets qui ne contiennent que du bruit
  out = out.replace(/[([{]\s*([^)\]}]*?)\s*[)\]}]/g, (whole, inner: string) =>
    NOISE.test(inner) ? ' ' : whole
  );
  out = out.replace(/\s{2,}/g, ' ').trim();

  let previous = '';
  while (out !== previous && out) {
    previous = out;
    // segment terminal introduit par un séparateur : « - Remastered », « | HD »
    out = out
      .replace(/\s*[-–—|]\s*([^-–—|]+?)\s*$/, (whole, tail: string) =>
        NOISE.test(tail) ? '' : whole
      )
      .trim();
    // mot terminal isolé, seulement s'il reste autre chose derrière
    out = out
      .replace(/(\S+)\s+(\S+)\s*$/, (whole, keep: string, tail: string) =>
        BARE_NOISE.test(tail) ? keep : whole
      )
      .trim();
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/** `Artiste - Topic`, `ArtisteVEVO` → `Artiste`. */
function cleanChannel(channel: string): string {
  return channel
    .replace(/\s*-\s*Topic\s*$/i, '')
    .replace(/VEVO\s*$/, '')
    .replace(/\s+-\s*Official(?:\s*Channel)?\s*$/i, '')
    .trim();
}

export interface SplitTitle {
  title: string;
  artist: string;
}

/**
 * Devine artiste et titre depuis un titre YouTube. Heuristique, donc jamais
 * appliquée en silence : l'écran d'import laisse corriger chaque ligne.
 * `Artiste - Titre` est la convention dominante, on la suppose.
 */
export function splitTitle(rawTitle: string, channel = ''): SplitTitle {
  let s = stripNoise(rawTitle);
  // numéro de piste en tête : « 01. », « 3) », « 12 - »
  s = s.replace(/^\s*\d{1,2}\s*[.)\]:–—-]\s+/, '');

  const parts = s
    .split(/\s+[-–—|]\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 2) {
    return { artist: clamp(parts[0]), title: clamp(parts.slice(1).join(' - ')) };
  }
  return { artist: clamp(cleanChannel(channel)), title: clamp(s || rawTitle) };
}

function clamp(s: string): string {
  return s.slice(0, 200).trim();
}
