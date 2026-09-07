import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const supabase = await createClient();

  const [{ data }, { data: members }] = await Promise.all([
    supabase
      .from('songs')
    .select('slug, updated_at')
    .eq('status', 'published')
    .eq('visibility', 'public')
      .order('published_at', { ascending: false })
      .limit(5000),
    supabase.from('profiles').select('username, created_at').limit(2000)
  ]);

  return [
    { url: base, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${base}/chansons`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 },
    {
      url: `${base}/mentions-legales`,
      lastModified: new Date(),
      changeFrequency: 'yearly' as const,
      priority: 0.2
    },
    ...(data ?? []).map((s) => ({
      url: `${base}/chansons/${s.slug}`,
      lastModified: new Date(s.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6
    })),
    ...(members ?? []).map((m) => ({
      url: `${base}/membres/${m.username}`,
      lastModified: new Date(m.created_at),
      changeFrequency: 'monthly' as const,
      priority: 0.3
    }))
  ];
}
