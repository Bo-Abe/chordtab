import { createClient } from '@/lib/supabase/server';
import type { Genre } from './types';

/** Liste des genres, dans l'ordre voulu par l'administrateur. */
export async function listGenres(): Promise<Genre[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('genres')
    .select('*')
    .order('position', { ascending: true })
    .order('label', { ascending: true });
  return (data ?? []) as Genre[];
}
