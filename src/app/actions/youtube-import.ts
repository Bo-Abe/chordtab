'use server';

/**
 * Import en lot d'une playlist YouTube — réservé aux administrateurs.
 *
 * Ce qui est importé n'est que des métadonnées : titre, artiste, lien vidéo.
 * Aucun accord, aucune parole — ils restent à saisir. Les chansons créées sont
 * donc des brouillons **privés** : elles n'entrent ni dans le catalogue ni dans
 * la file de modération tant qu'un humain ne les a pas travaillées.
 */

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/guard';
import { parseYouTubeId, youtubeWatchUrl } from '@/lib/youtube';
import { fetchPlaylist, splitTitle, IMPORT_MAX, type YouTubeError } from '@/lib/youtube-api';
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

/** Analyse une playlist et propose des chansons à créer, sans rien écrire. */
export async function previewYouTubePlaylist(url: string): Promise<PreviewResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const fetched = await fetchPlaylist(url);
  if (!fetched.ok) return { ok: false, error: message(fetched.reason, t) };

  const known = await existingVideos(supabase);
  const seen = new Set<string>();
  const candidates: ImportCandidate[] = [];

  for (const video of fetched.playlist.videos) {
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
    playlistName: fetched.playlist.name,
    candidates,
    truncated: fetched.playlist.truncated
  };
}

/**
 * Crée les chansons retenues. Les valeurs viennent du client, donc tout est
 * revalidé ici : identifiant vidéo, longueurs, nombre de lignes. Le client ne
 * choisit ni le statut, ni la visibilité, ni l'auteur.
 */
export async function importYouTubeSongs(
  items: ImportItem[],
  playlistName: string | null
): Promise<ImportResult> {
  const { supabase, t, userId, error: authError } = await requireAdmin();
  if (authError || !userId) return { ok: false, error: authError ?? t('err.adminOnly') };

  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: t('err.nothingSelected') };
  }
  if (items.length > IMPORT_MAX) {
    return { ok: false, error: t('err.tooManyItems', { max: IMPORT_MAX }) };
  }

  const known = await existingVideos(supabase);
  const seen = new Set<string>();
  const rows: {
    author_id: string;
    title: string;
    artist: string;
    content: string;
    video_url: string;
    visibility: 'private';
    status: 'draft';
    rights_ack: false;
  }[] = [];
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
      content: '',
      video_url: youtubeWatchUrl(videoId),
      // brouillon privé : hors catalogue et hors file de modération
      visibility: 'private',
      status: 'draft',
      rights_ack: false
    });
  }

  if (rows.length === 0) return { ok: false, error: t('err.nothingToImport'), skipped };

  const { data: created, error } = await supabase
    .from('songs')
    .insert(rows)
    .select('id, video_url');
  if (error) return { ok: false, error: error.message };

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

  revalidatePath('/me');
  revalidatePath('/admin/import');
  return result;
}
