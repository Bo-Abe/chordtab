'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

async function requireAdmin() {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, t, error: t('err.signInRequired') };

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return { supabase, t, error: t('err.adminOnly') };
  return { supabase, t, error: null };
}

export interface ModerationResult {
  ok: boolean;
  error?: string;
}

/** Publie une chanson en attente. */
export async function approveSong(id: string, note?: string): Promise<ModerationResult> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase
    .from('songs')
    .update({ status: 'published', review_note: note?.trim() || null })
    .eq('id', id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/admin');
  revalidatePath('/chansons');
  revalidatePath('/');
  return { ok: true };
}

/** Refuse une chanson : l'auteur peut corriger et re-soumettre. */
export async function rejectSong(id: string, note: string): Promise<ModerationResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };
  if (!note.trim()) return { ok: false, error: t('err.rejectReason') };

  const { error } = await supabase
    .from('songs')
    .update({ status: 'rejected', review_note: note.trim() })
    .eq('id', id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/admin');
  return { ok: true };
}

/** Retire une chanson déjà publiée (retour en brouillon côté auteur). */
export async function unpublishSong(id: string, note: string): Promise<ModerationResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase
    .from('songs')
    .update({ status: 'rejected', review_note: note.trim() || t('err.unpublishedNote') })
    .eq('id', id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/admin');
  revalidatePath('/chansons');
  return { ok: true };
}

/** Donne ou retire le rôle administrateur. */
export async function setUserRole(userId: string, role: 'user' | 'admin'): Promise<ModerationResult> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/admin/membres');
  return { ok: true };
}
