/**
 * Contrôles d'accès partagés par les Server Actions.
 *
 * Le rôle est relu en base à chaque appel, jamais pris dans un cookie ou un
 * paramètre : la garde de page n'est qu'une commodité d'affichage, l'action
 * doit se défendre seule. RLS reste la dernière ligne en dessous.
 */

import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import type { Translate } from '@/lib/i18n';

type Client = Awaited<ReturnType<typeof createClient>>;

export interface AdminGuard {
  supabase: Client;
  t: Translate;
  /** id de l'admin, seulement si `error` est null */
  userId: string | null;
  error: string | null;
}

export async function requireAdmin(): Promise<AdminGuard> {
  const { t } = await getT();
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return { supabase, t, userId: null, error: t('err.signInRequired') };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();
  if (profile?.role !== 'admin') {
    return { supabase, t, userId: null, error: t('err.adminOnly') };
  }
  return { supabase, t, userId: user.id, error: null };
}
