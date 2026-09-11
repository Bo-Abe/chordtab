'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { requireAdmin } from '@/lib/guard';
import { CODE_RE, slugifyCode } from '@/lib/slug';

export interface GenreResult {
  ok: boolean;
  error?: string;
}

interface GenreInput {
  code?: string;
  label: string;
  position?: number;
}

function clean(input: GenreInput) {
  return {
    label: (input.label ?? '').trim().slice(0, 60),
    position: Number.isFinite(input.position) ? Math.trunc(Number(input.position)) : 100
  };
}

/** Ajoute un genre. Le code est dérivé du libellé s'il n'est pas fourni. */
export async function createGenre(input: GenreInput): Promise<GenreResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { label, position } = clean(input);
  if (!label) return { ok: false, error: t('err.genreLabel') };

  const code = (input.code?.trim() || slugifyCode(label)).toLowerCase();
  if (!CODE_RE.test(code)) return { ok: false, error: t('err.countryCode') };

  const { error } = await supabase.from('genres').insert({ code, label, position });
  // 23505 = clé dupliquée : un code déjà pris est une erreur d'usage, pas un bug
  if (error) {
    return { ok: false, error: error.code === '23505' ? t('err.genreExists') : error.message };
  }

  revalidateBoth('/admin/genres');
  revalidateBoth('/chansons');
  return { ok: true };
}

/** Renomme un genre ou change sa place. Le code, lui, ne bouge pas. */
export async function updateGenre(code: string, input: GenreInput): Promise<GenreResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { label, position } = clean(input);
  if (!label) return { ok: false, error: t('err.genreLabel') };

  const { error } = await supabase.from('genres').update({ label, position }).eq('code', code);
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin/genres');
  revalidateBoth('/chansons');
  return { ok: true };
}

/**
 * Retire un genre. Les chansons qui le portaient ne sont pas supprimées : la
 * clé étrangère est en `on delete set null`, elles repassent sans genre.
 */
export async function deleteGenre(code: string): Promise<GenreResult> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase.from('genres').delete().eq('code', code);
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin/genres');
  revalidateBoth('/chansons');
  return { ok: true };
}
