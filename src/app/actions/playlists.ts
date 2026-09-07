'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

export interface PlaylistResult {
  ok: boolean;
  error?: string;
  id?: string;
}

export async function createPlaylist(name: string, isPublic = false): Promise<PlaylistResult> {
  const { t } = await getT();
  if (!name.trim()) return { ok: false, error: t('err.nameRequired') };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  const { data, error } = await supabase
    .from('playlists')
    .insert({ owner_id: user.id, name: name.trim(), is_public: isPublic })
    .select('id')
    .single();
  if (error) return { ok: false, error: error.message };

  revalidatePath('/me');
  return { ok: true, id: data.id };
}

export async function renamePlaylist(id: string, name: string, isPublic: boolean): Promise<PlaylistResult> {
  const { t } = await getT();
  if (!name.trim()) return { ok: false, error: t('err.nameRequired') };
  const supabase = await createClient();
  const { error } = await supabase
    .from('playlists')
    .update({ name: name.trim(), is_public: isPublic })
    .eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/me');
  revalidatePath(`/playlists/${id}`);
  return { ok: true, id };
}

export async function deletePlaylist(id: string): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('playlists').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/me');
  return { ok: true };
}

/** Ajoute une chanson en fin de playlist (sans doublon). */
export async function addToPlaylist(playlistId: string, songId: string): Promise<PlaylistResult> {
  const supabase = await createClient();

  const { data: last } = await supabase
    .from('playlist_items')
    .select('position')
    .eq('playlist_id', playlistId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase
    .from('playlist_items')
    .upsert(
      { playlist_id: playlistId, song_id: songId, position: (last?.position ?? -1) + 1 },
      { onConflict: 'playlist_id,song_id' }
    );
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/playlists/${playlistId}`);
  return { ok: true, id: playlistId };
}

export async function removeFromPlaylist(playlistId: string, songId: string): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('playlist_items')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('song_id', songId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/playlists/${playlistId}`);
  return { ok: true, id: playlistId };
}

/** Déplace une chanson d'un cran dans la playlist. */
export async function movePlaylistItem(
  playlistId: string,
  songId: string,
  direction: 'up' | 'down'
): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { data: items, error } = await supabase
    .from('playlist_items')
    .select('song_id, position')
    .eq('playlist_id', playlistId)
    .order('position', { ascending: true });
  if (error) return { ok: false, error: error.message };

  const idx = items.findIndex((i) => i.song_id === songId);
  const swap = direction === 'up' ? idx - 1 : idx + 1;
  if (idx < 0 || swap < 0 || swap >= items.length) return { ok: true, id: playlistId };

  const a = items[idx];
  const b = items[swap];
  const { error: e1 } = await supabase
    .from('playlist_items')
    .update({ position: b.position })
    .eq('playlist_id', playlistId)
    .eq('song_id', a.song_id);
  const { error: e2 } = await supabase
    .from('playlist_items')
    .update({ position: a.position })
    .eq('playlist_id', playlistId)
    .eq('song_id', b.song_id);
  if (e1 || e2) return { ok: false, error: (e1 ?? e2)!.message };

  revalidatePath(`/playlists/${playlistId}`);
  return { ok: true, id: playlistId };
}
