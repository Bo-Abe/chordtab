'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

/** Ajoute ou retire la chanson des favoris de l'utilisateur courant. */
export async function toggleFavorite(songId: string): Promise<{ ok: boolean; favorited?: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const { t } = await getT();
    return { ok: false, error: t('err.signInRequired') };
  }

  const { data: existing } = await supabase
    .from('favorites')
    .select('song_id')
    .eq('user_id', user.id)
    .eq('song_id', songId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('song_id', songId);
    if (error) return { ok: false, error: error.message };
    revalidateBoth('/me');
    return { ok: true, favorited: false };
  }

  const { error } = await supabase.from('favorites').insert({ user_id: user.id, song_id: songId });
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  return { ok: true, favorited: true };
}
