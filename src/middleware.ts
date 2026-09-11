import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { LOCALE_COOKIE, isLocale, localeFromAcceptLanguage, type Locale } from '@/lib/i18n';
import { PATH_HEADER, splitLocale, toCanonical, toLocalised } from '@/lib/locale-path';

const ONE_YEAR = 60 * 60 * 24 * 365;

const COOKIE_OPTIONS = { path: '/', maxAge: ONE_YEAR, sameSite: 'lax' } as const;

/**
 * Routes hors arbre linguistique : elles ne rendent aucune page et n'ont donc
 * pas de version par langue. Les préfixer casserait le retour d'OAuth, que
 * Supabase envoie sur une URL fixe.
 */
const NEUTRAL = ['/auth/'];

/**
 * Pochette générée d'une chanson. C'est une image, pas une page : elle vit
 * hors de l'arbre linguistique, et la préfixer imposerait une redirection à
 * chaque vignette de la liste.
 */
const COVER = /^\/chansons\/[^/]+\/cover$/;

/**
 * Langue à servir quand l'URL n'en porte pas : le choix déjà fait par le
 * visiteur d'abord, son navigateur ensuite.
 */
function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  return localeFromAcceptLanguage(request.headers.get('accept-language'));
}

/**
 * Rafraîchit la session Supabase, impose le préfixe de langue, traduit les
 * segments, protège les pages privées.
 *
 * L'ordre compte : la langue est posée **sur la requête** avant que la page ne
 * soit rendue, sinon `getT()` lirait l'ancien cookie et la page sortirait dans
 * la mauvaise langue au premier changement. C'est le mécanisme que
 * `@supabase/ssr` utilise déjà pour la session, réemployé tel quel.
 *
 * La traduction des segments se fait ici, par réécriture, et non par une
 * arborescence de fichiers en double : `/en/songs/x` est servi par
 * `src/app/[locale]/chansons/[slug]`. Une page à écrire, pas deux à garder
 * synchronisées.
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (NEUTRAL.some((prefix) => path.startsWith(prefix)) || COVER.test(path)) {
    return NextResponse.next({ request });
  }

  const { locale: urlLocale, rest } = splitLocale(path);

  // pas de préfixe : on renvoie vers la langue du visiteur. 307 et non 308 —
  // la langue cible dépend du visiteur, et une redirection permanente serait
  // mise en cache par le navigateur, figeant le premier choix pour toujours
  if (!urlLocale) {
    const url = request.nextUrl.clone();
    const locale = preferredLocale(request);
    url.pathname = `/${locale}${rest === '/' ? '' : rest}`;
    return NextResponse.redirect(url, 307);
  }

  const canonical = toCanonical(rest, urlLocale);

  /**
   * Une seule adresse par page et par langue.
   *
   * `/en/chansons` afficherait le même contenu que `/en/songs` : deux URL pour
   * une page, exactement le doublon qu'on cherche à éviter. 308 et non 307 :
   * cette forme-là est définitivement la mauvaise, contrairement au choix de
   * langue qui dépend du visiteur.
   */
  const expected = toLocalised(canonical, urlLocale);
  if (expected !== rest) {
    const url = request.nextUrl.clone();
    url.pathname = `/${urlLocale}${expected === '/' ? '' : expected}`;
    return NextResponse.redirect(url, 308);
  }

  // l'URL fait foi : le cookie suit, pour les prochaines visites sans préfixe
  request.cookies.set(LOCALE_COOKIE, urlLocale);

  /**
   * Le chemin demandé, transmis à l'application.
   *
   * Un composant serveur ne connaît pas l'URL courante — seulement ses propres
   * paramètres. Sans cet en-tête, le `layout` ne pourrait pas calculer la
   * canonique ni les `hreflang`, et il faudrait les réécrire dans chacune des
   * quinze pages.
   *
   * Les en-têtes sont recopiés à chaque construction de réponse, et jamais
   * avant : `request.cookies.set()` modifie l'en-tête `cookie`, qu'une copie
   * prise trop tôt figerait à sa valeur d'origine.
   */
  const tree = `/${urlLocale}${canonical === '/' ? '' : canonical}`;

  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set(PATH_HEADER, path);
    // réécriture vers l'arborescence réelle, invisible du navigateur : l'URL
    // affichée reste `/en/songs/x`
    if (tree !== path) {
      const url = request.nextUrl.clone();
      url.pathname = tree;
      return NextResponse.rewrite(url, { request: { headers } });
    }
    return NextResponse.next({ request: { headers } });
  };

  let response = forward();
  response.cookies.set(LOCALE_COOKIE, urlLocale, COOKIE_OPTIONS);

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
          response = forward();
          response.cookies.set(LOCALE_COOKIE, urlLocale, COOKIE_OPTIONS);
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

  // `/playlists` n'y figure pas : une playlist publique se lit sans compte,
  // et une playlist privée est déjà invisible par RLS — un visiteur tombe sur
  // un 404, pas sur une redirection qui confirmerait qu'elle existe
  const privatePrefixes = ['/me', '/nouveau', '/admin'];
  // on compare la forme **canonique** : `/en/new` doit être reconnu comme
  // `/nouveau`, et le préfixe de langue ne doit pas gêner la comparaison
  const needsAuth = privatePrefixes.some((p) => canonical === p || canonical.startsWith(p + '/'));

  if (!user && needsAuth) {
    const url = request.nextUrl.clone();
    url.pathname = `/${urlLocale}${toLocalised('/connexion', urlLocale)}`;
    // `next` garde la forme publique : c'est l'URL où le visiteur reviendra
    url.searchParams.set('next', path);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'
  ]
};
