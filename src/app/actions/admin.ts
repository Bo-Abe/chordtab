'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { requireAdmin } from '@/lib/guard';
import { BULK_MAX } from '@/lib/bulk';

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

  revalidateBoth('/admin');
  revalidateBoth('/chansons');
  revalidateBoth('/');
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

  revalidateBoth('/admin');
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

  revalidateBoth('/admin');
  revalidateBoth('/chansons');
  return { ok: true };
}

/**
 * Donne ou retire le rôle administrateur.
 *
 * On refuse de se retirer son propre rôle : l'administrateur qui clique par
 * mégarde perdrait l'accès à l'écran qui permet de le rendre, et il faudrait
 * repasser par le SQL Editor. Un autre administrateur peut toujours le
 * rétrograder — c'est le chemin voulu, il reste quelqu'un pour revenir dessus.
 *
 * Le contrôle vit ici, dans l'action, et pas seulement dans le bouton
 * désactivé : le client peut appeler la Server Action directement.
 * En dessous, le trigger `profiles_guard_role_trg` et la policy
 * `profiles_update_own` refusent déjà tout changement de rôle par un
 * non-administrateur.
 */
export async function setUserRole(userId: string, role: 'user' | 'admin'): Promise<ModerationResult> {
  const { supabase, t, userId: adminId, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  if (userId === adminId && role !== 'admin') {
    return { ok: false, error: t('err.noSelfDemote') };
  }

  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin/membres');
  revalidateBoth('/admin');
  return { ok: true };
}

/**
 * Met une chanson en avant, ou l'en retire. Le plafond de cinq est appliqué
 * par un trigger : deux admins qui cliquent en même temps ne peuvent pas en
 * créer six. Ici on ne fait que traduire son refus.
 */
export async function toggleFeatured(id: string, featured: boolean): Promise<ModerationResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  const { error } = await supabase
    .from('songs')
    .update({ featured_at: featured ? new Date().toISOString() : null })
    .eq('id', id);

  if (error) {
    // P0001 = RAISE EXCEPTION : ici, le plafond de mises en avant
    return { ok: false, error: error.code === 'P0001' ? t('err.featuredFull') : error.message };
  }

  revalidateBoth('/admin');
  revalidateBoth('/chansons');
  revalidateBoth('/');
  return { ok: true };
}


export interface BulkModerationResult extends ModerationResult {
  /** lignes réellement modifiées */
  updated?: number;
}

/**
 * Publie ou dépublie plusieurs chansons d'un coup, avec un motif commun.
 *
 * Le motif est **obligatoire pour une dépublication** et facultatif pour une
 * publication : le premier est renvoyé à l'auteur, qui doit savoir ce qu'on lui
 * reproche ; la seconde se passe d'explication. C'est déjà la règle de
 * `rejectSong()` prise une par une.
 *
 * Le même motif part sur toutes les lignes sélectionnées — c'est le principe
 * d'une action groupée. Pour un motif par chanson, les boutons de chaque ligne
 * restent là.
 *
 * `songs_guard_status` s'applique ligne à ligne comme d'habitude : il pose
 * `published_at`, `reviewed_by` et `reviewed_at`. Rien à dupliquer ici.
 */
export async function bulkModerate(
  ids: string[],
  action: 'publish' | 'unpublish',
  note: string,
  /**
   * Pose la déclaration de droits sur la sélection, au moment de publier.
   *
   * Pourquoi ici : l'import YouTube crée les chansons avec `rights_ack = false`,
   * et la file de modération les signale « droits non déclarés ». Sans ce
   * champ, il fallait ouvrir chaque chanson pour cocher une case.
   *
   * Elle ne fait qu'ajouter — jamais retirer. Retirer une déclaration est une
   * correction, pas une étape de publication : ça se fait dans « mon espace ».
   */
  rightsAck = false
): Promise<BulkModerationResult> {
  const { supabase, t, error: authError } = await requireAdmin();
  if (authError) return { ok: false, error: authError };

  if (!Array.isArray(ids) || ids.length === 0) return { ok: false, error: t('err.nothingSelected') };
  if (ids.length > BULK_MAX) return { ok: false, error: t('err.tooManyItems', { max: BULK_MAX }) };

  const reason = (note ?? '').trim().slice(0, 1000);
  if (action === 'unpublish' && !reason) return { ok: false, error: t('err.rejectReason') };

  const row =
    action === 'publish'
      ? {
          status: 'published' as const,
          review_note: reason || null,
          // uniquement à la publication, et uniquement pour la poser
          ...(rightsAck ? { rights_ack: true } : {})
        }
      : { status: 'rejected' as const, review_note: reason };

  const { data, error } = await supabase.from('songs').update(row).in('id', ids).select('id');
  if (error) return { ok: false, error: error.message };

  revalidateBoth('/admin');
  revalidateBoth('/chansons');
  revalidateBoth('/me');
  revalidateBoth('/');
  return { ok: true, updated: (data ?? []).length };
}
