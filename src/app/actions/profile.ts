'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';

export interface ProfileInput {
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
}

export interface ProfileResult {
  ok: boolean;
  error?: string;
}

const USERNAME_RE = /^[a-z0-9][a-z0-9_-]{2,23}$/;

/** Met à jour pseudo, nom affiché, bio et photo de profil. */
export async function updateProfile(input: ProfileInput): Promise<ProfileResult> {
  const { t } = await getT();
  const username = input.username.trim().toLowerCase();
  if (!USERNAME_RE.test(username)) return { ok: false, error: t('profile.usernameInvalid') };
  if (input.display_name.length > 80) return { ok: false, error: t('profile.displayNameTooLong') };
  if (input.bio.length > 500) return { ok: false, error: t('profile.bioTooLong') };

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  const { error } = await supabase
    .from('profiles')
    .update({
      username,
      display_name: input.display_name.trim() || username,
      bio: input.bio.trim() || null,
      avatar_url: input.avatar_url || null
    })
    .eq('id', user.id);

  if (error) {
    if (error.code === '23505') return { ok: false, error: t('profile.usernameTaken') };
    return { ok: false, error: error.message };
  }

  revalidateBoth('/me');
  revalidateBoth('/me/profil');
  revalidateBoth('/');
  return { ok: true };
}
