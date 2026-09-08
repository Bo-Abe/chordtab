import { createClient } from '@/lib/supabase/server';
import type { Country } from './types';

/** Liste des provenances, dans l'ordre voulu par l'administrateur. */
export async function listCountries(): Promise<Country[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('countries')
    .select('*')
    .order('position', { ascending: true })
    .order('label_fr', { ascending: true });
  return (data ?? []) as Country[];
}
