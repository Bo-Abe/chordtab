/**
 * File de lecture : enchaîner les chansons d'une playlist ou des favoris.
 * Le contexte voyage dans l'URL (`?file=playlist:<uuid>` ou `?file=favoris`),
 * ce qui garde les pages partageables et le rendu serveur.
 */

import type { createClient } from '@/lib/supabase/server';
import type { Translate } from '@/lib/i18n';

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type QueueContext = { kind: 'playlist'; id: string } | { kind: 'favoris' };

export interface QueueItem {
  slug: string;
  title: string;
  artist: string;
}

export interface Queue {
  /** valeur à remettre dans `?file=` */
  param: string;
  label: string;
  /** page d'origine (playlist ou onglet favoris) */
  href: string;
  items: QueueItem[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseQueueParam(file?: string): QueueContext | null {
  if (!file) return null;
  if (file === 'favoris') return { kind: 'favoris' };
  const m = /^playlist:(.+)$/.exec(file);
  if (m && UUID_RE.test(m[1])) return { kind: 'playlist', id: m[1] };
  return null;
}

export function queueParam(ctx: QueueContext): string {
  return ctx.kind === 'favoris' ? 'favoris' : `playlist:${ctx.id}`;
}

/** Construit le lien d'une chanson en conservant la file de lecture. */
export function songHref(slug: string, param?: string | null, autoplay = false): string {
  const qs = new URLSearchParams();
  if (param) qs.set('file', param);
  if (autoplay) qs.set('auto', '1');
  const q = qs.toString();
  return `/chansons/${slug}${q ? `?${q}` : ''}`;
}

/**
 * Charge la file. Les chansons devenues invisibles (dépubliées) sont
 * filtrées par RLS : on les retire simplement de la liste.
 */
export async function loadQueue(
  supabase: SupabaseClient,
  ctx: QueueContext,
  userId: string | null,
  t: Translate
): Promise<Queue | null> {
  if (ctx.kind === 'playlist') {
    const { data: playlist } = await supabase
      .from('playlists')
      .select('id, name')
      .eq('id', ctx.id)
      .maybeSingle();
    if (!playlist) return null;

    const { data } = await supabase
      .from('playlist_items')
      .select('position, song:songs(slug, title, artist)')
      .eq('playlist_id', ctx.id)
      .order('position', { ascending: true });

    return {
      param: queueParam(ctx),
      label: t('queue.playlistLabel', { name: playlist.name }),
      href: `/playlists/${playlist.id}`,
      items: toItems(data)
    };
  }

  if (!userId) return null;
  const { data } = await supabase
    .from('favorites')
    .select('created_at, song:songs(slug, title, artist)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return {
    param: 'favoris',
    label: t('queue.myFavorites'),
    href: '/me?vue=favoris',
    items: toItems(data)
  };
}

function toItems(rows: unknown): QueueItem[] {
  return ((rows ?? []) as { song: QueueItem | null }[])
    .map((r) => r.song)
    .filter((s): s is QueueItem => Boolean(s));
}
