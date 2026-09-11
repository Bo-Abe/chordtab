'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { requireAdmin } from '@/lib/guard';
import { CODE_RE, slugifyCode } from '@/lib/countries';

export interface CountryResult {
  ok: boolean;
  error?: string;
}

interface CountryInput {
  code?: string;
  labelFr: string;
  labelEn: string;
  position?: number;
}

function clean(input: CountryInput) {
  return {
    labelFr: (input.labelFr ?? '').trim().slice(0, 60),
    labelEn: (input.labelEn ?? '').trim().slice(0, 60),
    position: Number.isFinite(input.position) ? Math.trunc(Number(input.position)) : 100
  };
}

/** Ajoute une provenance. Le code est dérivé du libellé français s'il manque. */
export async function createCountry(input: CountryInput): Promise<CountryResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { labelFr, labelEn, position } = clean(input);
  if (!labelFr || !labelEn) return { ok: false, error: t('err.countryLabels') };

  const code = (input.code?.trim() || slugifyCode(labelFr)).toLowerCase();
  if (!CODE_RE.test(code)) return { ok: false, error: t('err.countryCode') };

  const { error } = await supabase
    .from('countries')
    .insert({ code, label_fr: labelFr, label_en: labelEn, position });
  // 23505 = clé dupliquée : un code déjà pris est une erreur d'usage, pas un bug
  if (error) {
    return { ok: false, error: error.code === '23505' ? t('err.countryExists') : error.message };
  }

  revalidateBoth('/admin/pays');
  revalidateBoth('/chansons');
  return { ok: true };
}

/** Renomme une provenance ou change sa place. Le code, lui, ne bouge pas. */
export async function updateCountry(code: string, input: CountryInput): Promise<CountryResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { labelFr, labelEn, position } = clean(input);
  if (!labelFr || !labelEn) return { ok: false, error: t('err.countryLabels') };

  const { error } = await supabase
    .from('countries')
    .update({ label_fr: labelFr, label_en: labelEn, position })
    .eq('code', code);
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin/pays');
  revalidateBoth('/chansons');
  return { ok: true };
}

/**
 * Retire une provenance. Les chansons qui la portaient ne sont pas supprimées :
 * la clé étrangère est en `on delete set null`, elles repassent simplement sans
 * provenance.
 */
export async function deleteCountry(code: string): Promise<CountryResult> {
  const { supabase, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase.from('countries').delete().eq('code', code);
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin/pays');
  revalidateBoth('/chansons');
  return { ok: true };
}
