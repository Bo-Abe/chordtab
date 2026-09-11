import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE, isLocale, localeFromAcceptLanguage } from '@/lib/i18n';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Première visite : on devine la langue via `Accept-Language` et on la fige. */
function ensureLocaleCookie(request: NextRequest, response: NextResponse) {
  if (isLocale(request.cookies.get(LOCALE_COOKIE)?.value)) return response;
  const locale = localeFromAcceptLanguage(request.headers.get('accept-language'));
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: ONE_YEAR,
    sameSite: 'lax'
  });
  return response;
}

/** Rafraîchit la session Supabase à chaque requête et protège les pages privées. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        }
      }
    }
  );

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // `/playlists` n'y figure pas : une playlist publique se lit sans compte,
  // et une playlist privée est déjà invisible par RLS — un visiteur tombe sur
  // un 404, pas sur une redirection qui confirmerait qu'elle existe
  const privatePrefixes = ['/me', '/nouveau', '/admin'];
  const needsAuth = privatePrefixes.some((p) => path === p || path.startsWith(p + '/'));

  if (!user && needsAuth) {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.searchParams.set('next', path);
    return ensureLocaleCookie(request, NextResponse.redirect(url));
  }

  return ensureLocaleCookie(request, response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)']
};
