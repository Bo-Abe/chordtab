import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Échange le code d'authentification (lien magique / OAuth) contre une session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/me';

  if (!code) {
    return NextResponse.redirect(`${origin}/connexion?erreur=lien-invalide`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/connexion?erreur=${encodeURIComponent(error.message)}`);
  }

  // `next` vient de l'URL : on n'accepte qu'un chemin interne
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/me';
  return NextResponse.redirect(`${origin}${safeNext}`);
}
