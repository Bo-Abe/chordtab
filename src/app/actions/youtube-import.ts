'use server';

/**
 * Import YouTube — réservé aux administrateurs.
 *
 * Une playlist entière ou une seule vidéo : le lien collé décide, l'admin n'a
 * rien à choisir. Voir `fetchImportSource`.
 *
 * Ce qui est importé n'est que des métadonnées : titre, artiste, lien vidéo.
 * Aucun accord, aucune parole — ils restent à saisir, et `IMPORTED_SONG_CONTENT`
 * le dit sur la page plutôt que de la laisser muette. Les chansons créées sont
 * des brouillons **privés** : elles n'entrent ni dans le catalogue ni dans la
 * file de modération tant qu'un humain ne les a pas travaillées.
 */

import { revalidateBoth } from '@/lib/revalidate';
import { requireAdmin } from '@/lib/guard';
import { CODE_RE } from '@/lib/slug';
import { parseYouTubeId, youtubeWatchUrl } from '@/lib/youtube';
import { IMPORTED_SONG_CONTENT } from '@/lib/song-content';
import { fetchImportSource, splitTitle, IMPORT_MAX, type YouTubeError } from '@/lib/youtube-api';
import type { Translate } from '@/lib/i18n';

export interface ImportCandidate {
  videoId: string;
  title: string;
  artist: string;
  rawTitle: string;
  /** une chanson pointe déjà cette vidéo */
  exists: boolean;
  existingSlug: string | null;
}

export interface PreviewResult {
  ok: boolean;
  error?: string;
  /** ce que le lien a donné : une playlist, ou une vidéo seule */
  kind?: 'playlist' | 'video';
  /** nom de la playlist ; vide pour une vidéo seule */
  playlistName?: string;
  candidates?: ImportCandidate[];
  /** la playlist dépasse le plafond d'import */
  truncated?: boolean;
}

export interface ImportItem {
  videoId: string;
  title: string;
  artist: string;
}

/**
 * Champs communs posés sur toutes les chansons de l'import.
 *
 * Un import vient presque toujours d'une playlist homogène — un album, une
 * scène, une année. Les saisir une fois vaut mieux que rouvrir trente
 * brouillons pour taper la même chose. Chaque champ reste vide par défaut :
 * rien n'est deviné, la base pose ses propres valeurs par défaut (genre
 * « Other », provenance « Thaïlande ») si on ne dit rien.
 */
export interface ImportDefaults {
  /** code d'une ligne de `genres` */
  genre?: string | null;
  /** code d'une ligne de `countries` */
  country?: string | null;
  /** année sur quatre chiffres, en texte comme dans l'éditeur */
  year?: string | null;
  album?: string | null;
}

/** Champs communs validés, prêts à être fusionnés dans chaque ligne. */
interface SharedFields {
  genre?: string;
  country?: string;
  year?: number;
  album?: string;
}

/**
 * Valide les champs communs. Renvoie un message plutôt que de corriger en
 * silence : un genre refusé qui deviendrait « Other » sans le dire ferait
 * croire l'import réussi.
 *
 * Les codes ne sont pas relus en base — la clé étrangère s'en charge, et son
 * refus est traduit à l'insertion. Ici on ne filtre que la forme.
 */
function sharedFields(defaults: ImportDefaults | undefined, t: Translate):
  | { ok: true; fields: SharedFields }
  | { ok: false; error: string } {
  const fields: SharedFields = {};
  if (!defaults) return { ok: true, fields };

  const genre = (defaults.genre ?? '').trim();
  if (genre) {
    if (!CODE_RE.test(genre)) return { ok: false, error: t('err.unknownRef') };
    fields.genre = genre;
  }

  const country = (defaults.country ?? '').trim();
  if (country) {
    if (!CODE_RE.test(country)) return { ok: false, error: t('err.unknownRef') };
    fields.country = country;
  }

  const year = (defaults.year ?? '').trim();
  if (year) {
    if (!/^\d{4}$/.test(year)) return { ok: false, error: t('err.badYear') };
    fields.year = Number(year);
  }

  const album = (defaults.album ?? '').trim().slice(0, 200);
  if (album) fields.album = album;

  return { ok: true, fields };
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  created?: number;
  skipped?: number;
  /** playlist créée pour regrouper l'import */
  playlistId?: string;
}

function message(reason: YouTubeError, t: Translate): string {
  switch (reason) {
    case 'notConfigured':
      return t('err.ytNotConfigured');
    case 'badPlaylist':
      return t('err.badPlaylist');
    case 'badLink':
      return t('err.badLink');
    case 'notFound':
      return t('err.ytNotFound');
    case 'quota':
      return t('err.ytQuota');
    case 'forbidden':
      return t('err.ytForbidden');
    default:
      return t('err.ytApi');
  }
}

/**
 * Index des vidéos déjà présentes en base. Un admin voit toutes les chansons
 * (policy `songs_select`), donc le contrôle de doublon couvre aussi les
 * brouillons privés des autres membres.
 */
async function existingVideos(
  supabase: Awaited<ReturnType<typeof requireAdmin>>['supabase']
): Promise<Map<string, string>> {
  const { data } = await supabase
    .from('songs')
    .select('slug, video_url')
    .not('video_url', 'is', null)
    .limit(5000);

  const index = new Map<string, string>();
  for (const row of data ?? []) {
    const id = parseYouTubeId(row.video_url);
    // la base peut stocker youtu.be ou watch?v= : on compare des identifiants
    if (id && !index.has(id)) index.set(id, row.slug);
  }
  return index;
}

/**
 * Analyse un lien — playlist ou vidéo — et propose des chansons à créer, sans
 * rien écrire. Le découpage artiste / titre est une heuristique, d'où cette
 * étape de relecture avant toute écriture.
 */
export async function previewYouTubeImport(url: string): Promise<PreviewResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const fetched = await fetchImportSource(url);
  if (!fetched.ok) return { ok: false, error: message(fetched.reason, t) };

  const known = await existingVideos(supabase);
  const seen = new Set<string>();
  const candidates: ImportCandidate[] = [];

  for (const video of fetched.source.videos) {
    if (seen.has(video.videoId)) continue;
    seen.add(video.videoId);
    const { title, artist } = splitTitle(video.rawTitle, video.channel);
    const existingSlug = known.get(video.videoId) ?? null;
    candidates.push({
      videoId: video.videoId,
      title,
      artist,
      rawTitle: video.rawTitle,
      exists: existingSlug !== null,
      existingSlug
    });
  }

  return {
    ok: true,
    kind: fetched.source.kind,
    playlistName: fetched.source.name,
    candidates,
    truncated: fetched.source.truncated
  };
}

/**
 * Crée les chansons retenues. Les valeurs viennent du client, donc tout est
 * revalidé ici : identifiant vidéo, longueurs, nombre de lignes. Le client ne
 * choisit ni le statut, ni la visibilité, ni l'auteur.
 */
export async function importYouTubeSongs(
  items: ImportItem[],
  playlistName: string | null,
  defaults?: ImportDefaults
): Promise<ImportResult> {
  const { supabase, t, userId, error: authError } = await requireAdmin();
  if (authError || !userId) return { ok: false, error: authError ?? t('err.adminOnly') };

  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: t('err.nothingSelected') };
  }
  if (items.length > IMPORT_MAX) {
    return { ok: false, error: t('err.tooManyItems', { max: IMPORT_MAX }) };
  }

  const shared = sharedFields(defaults, t);
  if (!shared.ok) return { ok: false, error: shared.error };

  const known = await existingVideos(supabase);
  const seen = new Set<string>();
  const rows: ({
    author_id: string;
    title: string;
    artist: string;
    content: string;
    video_url: string;
    visibility: 'private';
    status: 'draft';
    rights_ack: false;
  } & SharedFields)[] = [];
  let skipped = 0;

  for (const item of items) {
    const videoId = parseYouTubeId(item?.videoId);
    if (!videoId) {
      skipped += 1;
      continue;
    }
    if (seen.has(videoId) || known.has(videoId)) {
      skipped += 1;
      continue;
    }
    const title = (item.title ?? '').trim().slice(0, 200);
    if (!title) {
      skipped += 1;
      continue;
    }
    seen.add(videoId);
    rows.push({
      author_id: userId,
      title,
      artist: (item.artist ?? '').trim().slice(0, 200),
      // appel à contribution plutôt qu'une page muette : l'import n'apporte
      // que des métadonnées, la grille reste à écrire et ça doit se lire
      content: IMPORTED_SONG_CONTENT,
      video_url: youtubeWatchUrl(videoId),
      // brouillon privé : hors catalogue et hors file de modération
      visibility: 'private',
      status: 'draft',
      rights_ack: false,
      // genre, provenance, année, album communs — absents si non renseignés,
      // pour laisser jouer les valeurs par défaut de la table
      ...shared.fields
    });
  }

  if (rows.length === 0) return { ok: false, error: t('err.nothingToImport'), skipped };

  const { data: created, error } = await supabase
    .from('songs')
    .insert(rows)
    .select('id, video_url');
  // 23503 = clé étrangère : un genre ou une provenance disparu entre l'ouverture
  // de l'écran et l'import
  if (error) {
    return { ok: false, error: error.code === '23503' ? t('err.unknownRef') : error.message };
  }

  const result: ImportResult = { ok: true, created: created.length, skipped };

  const name = playlistName?.trim().slice(0, 120);
  if (name) {
    const { data: playlist, error: plError } = await supabase
      .from('playlists')
      .insert({ owner_id: userId, name, is_public: false })
      .select('id')
      .single();

    if (plError) {
      // les chansons sont créées : on le dit plutôt que de faire croire à un échec
      result.error = plError.message;
    } else {
      // l'ordre d'insertion suit l'ordre de la playlist YouTube
      const order = new Map(rows.map((row, i) => [row.video_url, i]));
      const links = created
        .map((song) => ({
          playlist_id: playlist.id,
          song_id: song.id,
          position: order.get(song.video_url ?? '') ?? 0
        }))
        .sort((a, b) => a.position - b.position);

      const { error: itemsError } = await supabase.from('playlist_items').insert(links);
      if (itemsError) result.error = itemsError.message;
      else result.playlistId = playlist.id;
    }
  }

  revalidateBoth('/me');
  revalidateBoth('/admin/import');
  return result;
}
