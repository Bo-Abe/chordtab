import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getLocale } from '@/lib/i18n-server';
import { localePath } from '@/lib/locale-path';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // on rend la main sur l'accueil, dans la langue où le visiteur naviguait
  const locale = await getLocale();
  return NextResponse.redirect(new URL(localePath(locale, '/'), request.url), { status: 303 });
}
