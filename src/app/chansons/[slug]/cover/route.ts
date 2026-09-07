import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { coverSVG } from '@/lib/cover';

/**
 * Image générée à partir du titre, servie en SVG.
 * Sert de secours quand la chanson n'a ni image envoyée ni vidéo YouTube,
 * et d'image Open Graph. La lecture passe par RLS : une chanson privée
 * n'expose son image qu'à son auteur et aux administrateurs.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from('songs')
    .select('title, artist')
    .eq('slug', slug)
    .maybeSingle();

  if (!data) {
    return new NextResponse('Not found', { status: 404 });
  }

  return new NextResponse(coverSVG(data.title, data.artist), {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400'
    }
  });
}
