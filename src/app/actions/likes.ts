'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

export interface LikeResult {
  ok: boolean;
  error?: string;
  liked?: boolean;
  count?: number;
}

/**
 * Ajoute ou retire le « j'aime » de l'utilisateur courant. Un par membre et par
 * chanson : c'est la clé primaire `(song_id, user_id)` qui le garantit, pas ce
 * code — deux clics simultanés ne peuvent pas en produire deux.
 */
export async function toggleLike(songId: string): Promise<LikeResult> {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    const { t } = await getT();
    return { ok: false, error: t('err.signInRequired') };
  }

  const { data: existing } = await supabase
    .from('song_likes')
    .select('song_id')
    .eq('song_id', songId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('song_likes')
      .delete()
      .eq('song_id', songId)
      .eq('user_id', user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from('song_likes')
      .insert({ song_id: songId, user_id: user.id });
    if (error) return { ok: false, error: error.message };
  }

  const { count } = await supabase
    .from('song_likes')
    .select('*', { count: 'exact', head: true })
    .eq('song_id', songId);

  revalidateBoth('/chansons');
  return { ok: true, liked: !existing, count: count ?? 0 };
}
