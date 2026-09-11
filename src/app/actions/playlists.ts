'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

export interface PlaylistResult {
  ok: boolean;
  error?: string;
  id?: string;
}

/** Tri proposé sur une playlist ; il est appliqué une fois, pas mémorisé. */
export type PlaylistSort = 'titre' | 'artiste' | 'ajout';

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

  revalidateBoth('/me');
  return { ok: true, id: data.id };
}

export async function renamePlaylist(
  id: string,
  name: string,
  isPublic: boolean,
  description: string | null = null
): Promise<PlaylistResult> {
  const { t } = await getT();
  if (!name.trim()) return { ok: false, error: t('err.nameRequired') };
  const supabase = await createClient();
  const { error } = await supabase
    .from('playlists')
    .update({
      name: name.trim(),
      is_public: isPublic,
      description: description?.trim() ? description.trim() : null
    })
    .eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  revalidateBoth('/playlists');
  revalidateBoth(`/playlists/${id}`);
  return { ok: true, id };
}

export async function deletePlaylist(id: string): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('playlists').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  revalidateBoth('/playlists');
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

  revalidateBoth(`/playlists/${playlistId}`);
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
  revalidateBoth(`/playlists/${playlistId}`);
  return { ok: true, id: playlistId };
}

/**
 * Applique un ordre complet.
 *
 * L'appelant envoie la liste entière des chansons dans l'ordre voulu, et la
 * base écrit toutes les positions en une seule instruction
 * (`reorder_playlist`). L'ancienne version échangeait deux lignes par deux
 * `update` successifs : un échec entre les deux laissait deux morceaux à la
 * même position, donc un ordre de lecture indéterminé.
 */
export async function reorderPlaylist(playlistId: string, songIds: string[]): Promise<PlaylistResult> {
  if (songIds.length === 0) return { ok: true, id: playlistId };
  const supabase = await createClient();
  const { error } = await supabase.rpc('reorder_playlist', {
    p_playlist: playlistId,
    p_song_ids: songIds
  });
  if (error) return { ok: false, error: error.message };
  revalidateBoth(`/playlists/${playlistId}`);
  return { ok: true, id: playlistId };
}

/** Trie la playlist une fois pour toutes ; l'ordre obtenu reste modifiable. */
export async function sortPlaylist(playlistId: string, by: PlaylistSort): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('playlist_items')
    .select('song_id, added_at, position, song:songs(title, artist)')
    .eq('playlist_id', playlistId);
  if (error) return { ok: false, error: error.message };

  type Row = {
    song_id: string;
    added_at: string;
    song: { title: string; artist: string | null } | null;
  };
  const rows = (data ?? []) as unknown as Row[];

  // `localeCompare` avec sensibilité « base » : les accents et la casse ne
  // doivent pas séparer « Ame » de « Âme »
  const cmp = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' });
  const sorted = rows.slice().sort((a, b) => {
    if (by === 'ajout') return a.added_at.localeCompare(b.added_at);
    if (by === 'artiste') {
      const byArtist = cmp(a.song?.artist ?? '', b.song?.artist ?? '');
      if (byArtist !== 0) return byArtist;
    }
    return cmp(a.song?.title ?? '', b.song?.title ?? '');
  });

  return reorderPlaylist(playlistId, sorted.map((r) => r.song_id));
}

/**
 * Insère une chanson juste après une autre.
 *
 * Deux temps : l'ajout en fin de liste, puis un réordonnancement complet.
 * L'ajout seul ne peut pas « faire de la place » au milieu — les positions
 * sont des entiers — et le réordonnancement, lui, est atomique.
 */
export async function playNextInPlaylist(
  playlistId: string,
  songId: string,
  afterSongId: string
): Promise<PlaylistResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('playlist_items')
    .select('song_id')
    .eq('playlist_id', playlistId)
    .order('position', { ascending: true });
  if (error) return { ok: false, error: error.message };

  const current = (data ?? []).map((r) => r.song_id);
  if (!current.includes(songId)) {
    const added = await addToPlaylist(playlistId, songId);
    if (!added.ok) return added;
  }

  const without = current.filter((id) => id !== songId);
  const at = without.indexOf(afterSongId);
  // chanson de référence absente : on se contente de l'ajout en fin de liste
  if (at < 0) return { ok: true, id: playlistId };

  const order = [...without.slice(0, at + 1), songId, ...without.slice(at + 1)];
  return reorderPlaylist(playlistId, order);
}

/**
 * Copie une playlist dans son propre compte.
 *
 * Fonctionne aussi sur la playlist publique de quelqu'un d'autre : la lecture
 * est autorisée par RLS, l'écriture crée une playlist dont on est le
 * propriétaire. La copie part privée — republier ce qu'on vient de copier
 * doit être un geste explicite.
 */
export async function duplicatePlaylist(id: string): Promise<PlaylistResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  const { data: source, error: readError } = await supabase
    .from('playlists')
    .select('name, description')
    .eq('id', id)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  if (!source) return { ok: false, error: t('err.notFound') };

  const { data: items, error: itemsError } = await supabase
    .from('playlist_items')
    .select('song_id')
    .eq('playlist_id', id)
    .order('position', { ascending: true });
  if (itemsError) return { ok: false, error: itemsError.message };

  const { data: copy, error: createError } = await supabase
    .from('playlists')
    .insert({
      owner_id: user.id,
      name: t('playlist.copyName', { name: source.name }).slice(0, 120),
      description: source.description,
      is_public: false
    })
    .select('id')
    .single();
  if (createError) return { ok: false, error: createError.message };

  if (items && items.length > 0) {
    const { error: fillError } = await supabase.from('playlist_items').insert(
      items.map((row, i) => ({ playlist_id: copy.id, song_id: row.song_id, position: i }))
    );
    if (fillError) return { ok: false, error: fillError.message };
  }

  revalidateBoth('/me');
  return { ok: true, id: copy.id };
}
