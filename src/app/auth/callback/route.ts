import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getLocale } from '@/lib/i18n-server';
import { localePath } from '@/lib/locale-path';

/**
 * Échange le code d'authentification (lien magique / OAuth) contre une session.
 *
 * Route neutre : Supabase la renvoie sur une URL fixe, sans préfixe de langue.
 * Le middleware la laisse donc passer, et c'est ici qu'on relit la langue dans
 * le cookie pour renvoyer le visiteur dans la bonne moitié du site.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const locale = await getLocale();
  const signIn = localePath(locale, '/connexion');
  const home = localePath(locale, '/me');
  const next = searchParams.get('next') ?? home;

  if (!code) {
    return NextResponse.redirect(`${origin}${signIn}?erreur=lien-invalide`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}${signIn}?erreur=${encodeURIComponent(error.message)}`);
  }

  // `next` vient de l'URL : on n'accepte qu'un chemin interne. `localePath`
  // est idempotent, donc un chemin déjà préfixé garde sa langue
  const internal = next.startsWith('/') && !next.startsWith('//');
  return NextResponse.redirect(`${origin}${internal ? localePath(locale, next) : home}`);
}
