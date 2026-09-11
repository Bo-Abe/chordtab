/**
 * File de lecture : enchaîner les chansons d'une playlist ou des favoris.
 *
 * Tout l'état de lecture voyage dans l'URL — `?file=playlist:<uuid>`,
 * `&mix=<graine>`, `&loop=all|one` — et rien n'est gardé en mémoire côté
 * client. Trois conséquences voulues : la page reste rendue par le serveur,
 * un lien envoyé à quelqu'un rejoue exactement la même file dans le même
 * ordre, et revenir en arrière dans l'historique ne casse pas la lecture.
 *
 * C'est aussi pourquoi la lecture aléatoire est une **permutation
 * déterministe** tirée d'une graine, et non un tirage à chaque affichage :
 * sans graine, « suivant » ne pourrait pas savoir ce qui a déjà été joué.
 */

import type { createClient } from '@/lib/supabase/server';
import type { Translate } from '@/lib/i18n';

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type QueueContext = { kind: 'playlist'; id: string } | { kind: 'favoris' };

/** `off` avance jusqu'au bout puis s'arrête, `all` boucle, `one` rejoue. */
export type LoopMode = 'off' | 'all' | 'one';

export interface QueueItem {
  id: string;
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

/** Réglages de lecture lus dans l'URL. */
export interface QueuePlay {
  /** graine de la permutation aléatoire, `null` = ordre naturel */
  mix: number | null;
  loop: LoopMode;
}

export const NO_PLAY: QueuePlay = { mix: null, loop: 'off' };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIX_MAX = 999999;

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

/** La graine vient de l'URL : hors bornes ou non numérique, on l'ignore. */
export function parseMix(raw?: string): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > MIX_MAX) return null;
  return n;
}

export function parseLoop(raw?: string): LoopMode {
  return raw === 'all' || raw === 'one' ? raw : 'off';
}

export function newMix(): number {
  return 1 + Math.floor(Math.random() * MIX_MAX);
}

/** Générateur reproductible (mulberry32) : même graine, même ordre. */
function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mélange de Fisher-Yates, piloté par la graine. */
export function shuffled<T>(items: T[], seed: number): T[] {
  const a = items.slice();
  const rnd = rngFrom(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface SongLink extends Partial<QueuePlay> {
  /** valeur de `?file=` ; absente, le lien sort de la file */
  param?: string | null;
  autoplay?: boolean;
}

/** Construit le lien d'une chanson en conservant la file et ses réglages. */
export function songHref(slug: string, link: SongLink = {}): string {
  const qs = new URLSearchParams();
  if (link.param) qs.set('file', link.param);
  if (link.mix != null) qs.set('mix', String(link.mix));
  if (link.loop && link.loop !== 'off') qs.set('loop', link.loop);
  if (link.autoplay) qs.set('auto', '1');
  const q = qs.toString();
  return `/chansons/${slug}${q ? `?${q}` : ''}`;
}

/**
 * Charge la file, dans l'ordre de lecture effectif.
 *
 * Les chansons devenues invisibles (dépubliées) sont filtrées par RLS : on
 * les retire simplement de la liste, sans trou dans la numérotation.
 */
export async function loadQueue(
  supabase: SupabaseClient,
  ctx: QueueContext,
  userId: string | null,
  t: Translate,
  play: QueuePlay = NO_PLAY
): Promise<Queue | null> {
  const queue = await loadRaw(supabase, ctx, userId, t);
  if (!queue) return null;
  return play.mix == null ? queue : { ...queue, items: shuffled(queue.items, play.mix) };
}

async function loadRaw(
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
      .select('position, song:songs(id, slug, title, artist)')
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
    .select('created_at, song:songs(id, slug, title, artist)')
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

/** Ce dont la barre de lecture a besoin ; calculé côté serveur. */
export interface QueueNav {
  label: string;
  href: string;
  /**
   * Retour à la playlist en signalant la chanson en cours (`?en=<slug>`).
   * C'est ce qui permet à la page playlist de marquer la ligne jouée et
   * d'offrir « lire ensuite » sur les autres.
   */
  listHref: string;
  index: number; // 0-based
  total: number;
  prevHref: string | null;
  nextHref: string | null;
  loop: LoopMode;
  mix: number | null;
  /** bascule l'aléatoire en gardant la chanson courante */
  shuffleHref: string;
  /** enchaîne off → all → one → off */
  loopHref: string;
  /** playlist dont on peut retirer la chanson courante, si on en est le propriétaire */
  removable: { playlistId: string; songId: string } | null;
}

const NEXT_LOOP: Record<LoopMode, LoopMode> = { off: 'all', all: 'one', one: 'off' };

/**
 * Position de la chanson dans la file et liens de navigation.
 *
 * En `loop: 'all'` les extrémités se rejoignent — « suivant » sur la dernière
 * revient à la première. En `loop: 'one'` la navigation reste celle de `off` :
 * répéter une chanson est le travail du lecteur, pas celui des liens, sinon
 * « suivant » deviendrait un bouton qui ne fait rien.
 */
export function queueNav(
  queue: Queue,
  slug: string,
  play: QueuePlay,
  ownedPlaylistSongId: string | null = null
): QueueNav | null {
  const index = queue.items.findIndex((i) => i.slug === slug);
  if (index < 0) return null;

  const total = queue.items.length;
  const wrap = play.loop === 'all';
  const prev = index > 0 ? queue.items[index - 1] : wrap ? queue.items[total - 1] : null;
  const next = index < total - 1 ? queue.items[index + 1] : wrap ? queue.items[0] : null;
  const link = { param: queue.param, mix: play.mix, loop: play.loop };
  const playlistId = /^playlist:(.+)$/.exec(queue.param)?.[1] ?? null;

  return {
    label: queue.label,
    href: queue.href,
    listHref: `${queue.href}${queue.href.includes('?') ? '&' : '?'}en=${encodeURIComponent(slug)}`,
    index,
    total,
    // une file d'un seul morceau ne boucle pas sur elle-même
    prevHref: prev && total > 1 ? songHref(prev.slug, { ...link, autoplay: true }) : null,
    nextHref: next && total > 1 ? songHref(next.slug, { ...link, autoplay: true }) : null,
    loop: play.loop,
    mix: play.mix,
    shuffleHref: songHref(slug, { ...link, mix: play.mix == null ? newMix() : null }),
    loopHref: songHref(slug, { ...link, loop: NEXT_LOOP[play.loop] }),
    removable: playlistId && ownedPlaylistSongId ? { playlistId, songId: ownedPlaylistSongId } : null
  };
}
