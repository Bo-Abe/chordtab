'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { parseYouTubeId } from '@/lib/youtube';
import { getT } from '@/lib/i18n-server';
import type { Translate } from '@/lib/i18n';
import type { SongVisibility } from '@/lib/types';

export interface SongInput {
  id?: string;
  title: string;
  artist: string;
  album?: string;
  year?: string;
  song_key?: string;
  capo?: number;
  content: string;
  video_url?: string;
  cover_url?: string | null;
  /** code d'une ligne de `countries`, chaîne vide = non renseigné */
  country?: string | null;
  /** code d'une ligne de `genres`, chaîne vide = non renseigné */
  genre?: string | null;
  /** 'private' = visible seulement par l'auteur et les admins */
  visibility?: SongVisibility;
  rights_ack: boolean;
  submit: boolean; // true = envoyer en validation, false = brouillon
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  slug?: string;
  id?: string;
}

function validate(input: SongInput, t: Translate): string | null {
  if (!input.title?.trim()) return t('err.titleRequired');
  if (input.title.length > 200) return t('err.titleTooLong');
  if ((input.content ?? '').length > 60000) return t('err.contentTooLong');
  if (input.video_url && !parseYouTubeId(input.video_url)) return t('err.badYouTube');
  if (input.cover_url && input.cover_url.length > 500) return t('err.coverUrlTooLong');
  if (input.cover_url && !/^https?:\/\//i.test(input.cover_url)) return t('err.coverNotUrl');
  if (input.capo != null && (input.capo < 0 || input.capo > 11)) return t('err.capoRange');
  if (input.year && !/^\d{4}$/.test(input.year)) return t('err.badYear');
  const wantsReview = input.submit && input.visibility !== 'private';
  if (wantsReview && !input.rights_ack) return t('err.rightsRequired');
  if (wantsReview && !input.content.trim()) return t('err.emptySong');
  return null;
}

/** Crée ou met à jour une chanson de l'utilisateur courant. */
export async function saveSong(input: SongInput): Promise<ActionResult> {
  const { t } = await getT();
  const invalid = validate(input, t);
  if (invalid) return { ok: false, error: invalid };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  const row = {
    title: input.title.trim(),
    artist: (input.artist ?? '').trim(),
    album: input.album?.trim() || null,
    year: input.year ? Number(input.year) : null,
    song_key: input.song_key?.trim() || null,
    capo: input.capo ?? 0,
    content: input.content ?? '',
    video_url: input.video_url?.trim() || null,
    cover_url: input.cover_url?.trim() || null,
    country: input.country?.trim() || null,
    genre: input.genre?.trim() || null,
    visibility: (input.visibility ?? 'public') as SongVisibility,
    rights_ack: !!input.rights_ack,
    // une chanson privée ne passe pas par la modération
    status: (input.submit && input.visibility !== 'private' ? 'pending' : 'draft') as
      | 'pending'
      | 'draft'
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('songs')
      .update(row)
      .eq('id', input.id)
      .select('id, slug')
      .single();
    // 23503 = clé étrangère : une provenance supprimée entre-temps
    if (error) {
      return { ok: false, error: error.code === '23503' ? t('err.unknownCountry') : error.message };
    }
    revalidateBoth('/me');
    revalidateBoth(`/chansons/${data.slug}`);
    return { ok: true, slug: data.slug, id: data.id };
  }

  const { data, error } = await supabase
    .from('songs')
    .insert({ ...row, author_id: user.id })
    .select('id, slug')
    .single();
  if (error) {
    return { ok: false, error: error.code === '23503' ? t('err.unknownCountry') : error.message };
  }

  revalidateBoth('/me');
  return { ok: true, slug: data.slug, id: data.id };
}

/**
 * Envoie un brouillon en file de modération. Une chanson déjà publiée
 * auparavant y repasse aussi : `published_at` reste renseigné, c'est ce qui
 * permet à la file de la présenter comme une révision et non comme une
 * nouveauté.
 */
export async function submitSong(id: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: song, error: readErr } = await supabase
    .from('songs')
    .select('content, rights_ack, slug, visibility')
    .eq('id', id)
    .single();
  if (readErr) return { ok: false, error: readErr.message };
  if (song.visibility === 'private') {
    return { ok: false, error: t('err.privateBeforeSubmit') };
  }
  if (!song.content.trim()) return { ok: false, error: t('err.emptySong') };
  if (!song.rights_ack) return { ok: false, error: t('err.rightsMissing') };

  const { error } = await supabase.from('songs').update({ status: 'pending' }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  return { ok: true, slug: song.slug };
}

export async function deleteSong(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('songs').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  revalidateBoth('/chansons');
  return { ok: true };
}
