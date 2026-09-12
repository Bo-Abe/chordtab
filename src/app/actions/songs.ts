'use server';

import { revalidateBoth } from '@/lib/revalidate';
import { createClient } from '@/lib/supabase/server';
import { parseYouTubeId } from '@/lib/youtube';
import { getT } from '@/lib/i18n-server';
import type { Translate } from '@/lib/i18n';
import { BULK_MAX } from '@/lib/bulk';
import type { Song, SongVisibility } from '@/lib/types';

export interface SongInput {
  id?: string;
  title: string;
  artist: string;
  album?: string;
  year?: string;
  song_key?: string;
  capo?: number;
  content: string;
  video_url?: string;
  cover_url?: string | null;
  /** code d'une ligne de `countries`, chaîne vide = non renseigné */
  country?: string | null;
  /** code d'une ligne de `genres`, chaîne vide = non renseigné */
  genre?: string | null;
  /** 'private' = visible seulement par l'auteur et les admins */
  visibility?: SongVisibility;
  rights_ack: boolean;
  submit: boolean; // true = envoyer en validation, false = brouillon
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  slug?: string;
  id?: string;
}

function validate(input: SongInput, t: Translate): string | null {
  if (!input.title?.trim()) return t('err.titleRequired');
  if (input.title.length > 200) return t('err.titleTooLong');
  if ((input.content ?? '').length > 60000) return t('err.contentTooLong');
  if (input.video_url && !parseYouTubeId(input.video_url)) return t('err.badYouTube');
  if (input.cover_url && input.cover_url.length > 500) return t('err.coverUrlTooLong');
  if (input.cover_url && !/^https?:\/\//i.test(input.cover_url)) return t('err.coverNotUrl');
  if (input.capo != null && (input.capo < 0 || input.capo > 11)) return t('err.capoRange');
  if (input.year && !/^\d{4}$/.test(input.year)) return t('err.badYear');
  const wantsReview = input.submit && input.visibility !== 'private';
  if (wantsReview && !input.rights_ack) return t('err.rightsRequired');
  /*
   * Une chanson doit apporter quelque chose : des paroles et des accords, ou
   * une vidéo. Exiger du texte seul fermait la porte à l'import YouTube, qui
   * crée des morceaux à `content` vide avec leur seule vidéo — un karaoké ou
   * un tuto n'a pas toujours de grille d'accords à saisir. Les deux vides
   * restent refusés : c'est alors une page sans contenu.
   */
  if (wantsReview && !input.content.trim() && !input.video_url?.trim()) {
    return t('err.emptySong');
  }
  return null;
}

/** Crée ou met à jour une chanson de l'utilisateur courant. */
export async function saveSong(input: SongInput): Promise<ActionResult> {
  const { t } = await getT();
  const invalid = validate(input, t);
  if (invalid) return { ok: false, error: invalid };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  const row = {
    title: input.title.trim(),
    artist: (input.artist ?? '').trim(),
    album: input.album?.trim() || null,
    year: input.year ? Number(input.year) : null,
    song_key: input.song_key?.trim() || null,
    capo: input.capo ?? 0,
    content: input.content ?? '',
    video_url: input.video_url?.trim() || null,
    cover_url: input.cover_url?.trim() || null,
    country: input.country?.trim() || null,
    genre: input.genre?.trim() || null,
    visibility: (input.visibility ?? 'public') as SongVisibility,
    rights_ack: !!input.rights_ack,
    // une chanson privée ne passe pas par la modération
    status: (input.submit && input.visibility !== 'private' ? 'pending' : 'draft') as
      | 'pending'
      | 'draft'
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('songs')
      .update(row)
      .eq('id', input.id)
      .select('id, slug')
      .single();
    // 23503 = clé étrangère : une provenance supprimée entre-temps
    if (error) {
      return { ok: false, error: error.code === '23503' ? t('err.unknownCountry') : error.message };
    }
    revalidateBoth('/me');
    revalidateBoth(`/chansons/${data.slug}`);
    return { ok: true, slug: data.slug, id: data.id };
  }

  const { data, error } = await supabase
    .from('songs')
    .insert({ ...row, author_id: user.id })
    .select('id, slug')
    .single();
  if (error) {
    return { ok: false, error: error.code === '23503' ? t('err.unknownCountry') : error.message };
  }

  revalidateBoth('/me');
  return { ok: true, slug: data.slug, id: data.id };
}

/**
 * Envoie un brouillon en file de modération. Une chanson déjà publiée
 * auparavant y repasse aussi : `published_at` reste renseigné, c'est ce qui
 * permet à la file de la présenter comme une révision et non comme une
 * nouveauté.
 */
export async function submitSong(id: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: song, error: readErr } = await supabase
    .from('songs')
    .select('content, video_url, rights_ack, slug, visibility')
    .eq('id', id)
    .single();
  if (readErr) return { ok: false, error: readErr.message };
  if (song.visibility === 'private') {
    return { ok: false, error: t('err.privateBeforeSubmit') };
  }
  // même règle que `validate()` : du texte, ou une vidéo
  if (!song.content.trim() && !(song.video_url ?? '').trim()) {
    return { ok: false, error: t('err.emptySong') };
  }
  if (!song.rights_ack) return { ok: false, error: t('err.rightsMissing') };

  const { error } = await supabase.from('songs').update({ status: 'pending' }).eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  return { ok: true, slug: song.slug };
}

export async function deleteSong(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('songs').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  revalidateBoth('/me');
  revalidateBoth('/chansons');
  return { ok: true };
}


/**
 * Champs modifiables en lot. Une clé **absente** n'est pas touchée — ce n'est
 * pas la même chose qu'une chaîne vide, qui viderait le champ. D'où le choix de
 * ne recopier que les clés présentes plutôt que de construire une ligne
 * complète : une ligne complète écraserait l'album de trente chansons avec du
 * vide parce que l'écran ne l'a pas demandé.
 */
export interface BulkPatch {
  visibility?: SongVisibility;
  /**
   * Déclaration de droits. Booléen, donc `undefined` — et non `false` — veut
   * dire « ne pas y toucher » : une valeur à deux états a besoin d'un
   * troisième pour exprimer l'abstention.
   */
  rights_ack?: boolean;
  /** code d'une ligne de `countries` */
  country?: string;
  /** code d'une ligne de `genres` */
  genre?: string;
  album?: string;
  /** année sur quatre chiffres, en texte comme dans l'éditeur */
  year?: string;
}

export interface BulkResult {
  ok: boolean;
  error?: string;
  /** lignes réellement modifiées — peut être inférieur à la sélection */
  updated?: number;
}

/**
 * Modifie plusieurs chansons d'un coup : visibilité, provenance, genre, album,
 * année.
 *
 * **Aucun filtre sur l'auteur ici, et c'est voulu.** La policy `songs_update`
 * impose déjà `author_id = auth.uid() or is_admin()` : une ligne qui n'est pas
 * à vous n'est simplement pas touchée. Réécrire la condition en TypeScript
 * donnerait deux règles à tenir d'accord, dont une seule fait foi.
 *
 * En revanche on renvoie le **nombre de lignes réellement modifiées** : sans
 * ça, une sélection partiellement refusée passerait pour un succès complet.
 */
export async function bulkUpdateSongs(ids: string[], patch: BulkPatch): Promise<BulkResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  if (!Array.isArray(ids) || ids.length === 0) return { ok: false, error: t('err.nothingSelected') };
  if (ids.length > BULK_MAX) return { ok: false, error: t('err.tooManyItems', { max: BULK_MAX }) };

  /**
   * Ligne partielle typée, et non un sac de clés : c'est ce qui fait qu'une
   * faute de frappe sur un nom de colonne échoue à la compilation plutôt qu'au
   * milieu d'une modification de deux cents chansons.
   */
  const row: Partial<
    Pick<Song, 'visibility' | 'country' | 'genre' | 'album' | 'year' | 'rights_ack'>
  > = {};
  if (patch.visibility === 'public' || patch.visibility === 'private') {
    row.visibility = patch.visibility;
  }
  /**
   * La déclaration de droits est une affirmation juridique, faite ici sur
   * plusieurs chansons à la fois. Rien ne la coche à la place du membre : elle
   * n'entre dans la requête que si elle a été choisie explicitement, et
   * l'écran affiche le texte complet de ce qui est déclaré avant d'appliquer.
   *
   * La retirer est possible — on peut s'être trompé. Cela ne dépublie pas
   * pour autant : la file de modération montre « droits non déclarés », et
   * c'est à un administrateur de trancher.
   */
  if (typeof patch.rights_ack === 'boolean') row.rights_ack = patch.rights_ack;
  if (patch.country != null) row.country = patch.country.trim() || null;
  if (patch.genre != null) row.genre = patch.genre.trim() || null;
  if (patch.album != null) row.album = patch.album.trim().slice(0, 200) || null;
  if (patch.year != null) {
    const year = patch.year.trim();
    if (year && !/^\d{4}$/.test(year)) return { ok: false, error: t('err.badYear') };
    row.year = year ? Number(year) : null;
  }

  if (Object.keys(row).length === 0) return { ok: false, error: t('err.nothingToChange') };

  const { data, error } = await supabase.from('songs').update(row).in('id', ids).select('id');
  // 23503 = clé étrangère : un genre ou une provenance supprimé entre-temps
  if (error) {
    return { ok: false, error: error.code === '23503' ? t('err.unknownRef') : error.message };
  }

  const touched = (data ?? []).map((s) => s.id);

  /**
   * Une chanson privée n'a rien à faire dans la file de modération : c'est la
   * règle que `submitSong()` applique déjà en refusant d'y envoyer un morceau
   * privé. Sans ce retour en brouillon, passer trente chansons en privé
   * laisserait trente lignes invisibles à traiter dans /admin.
   */
  if (row.visibility === 'private' && touched.length) {
    const { error: statusError } = await supabase
      .from('songs')
      .update({ status: 'draft' })
      .in('id', touched)
      .eq('status', 'pending');
    if (statusError) return { ok: false, error: statusError.message };
  }

  revalidateBoth('/me');
  revalidateBoth('/chansons');
  revalidateBoth('/admin');
  revalidateBoth('/');
  return { ok: true, updated: touched.length };
}


export interface BulkSubmitResult {
  ok: boolean;
  error?: string;
  /** chansons réellement passées en file de modération */
  submitted?: number;
  /** refusées parce que privées */
  blockedPrivate?: number;
  /** refusées faute de déclaration de droits */
  blockedRights?: number;
  /** refusées faute de contenu et de vidéo */
  blockedEmpty?: number;
}

/**
 * Envoie plusieurs chansons en file de modération d'un coup.
 *
 * Après un import YouTube de trente vidéos, l'envoi ligne à ligne faisait
 * trente clics. Les brouillons n'apparaissent pas dans `/admin` — la file ne
 * montre que le `pending` — donc la publication groupée côté modération ne
 * pouvait pas les rattraper : il fallait bien un envoi groupé ici.
 *
 * **Les mêmes trois conditions que `submitSong()`**, chanson par chanson : pas
 * privée, droits déclarés, quelque chose à montrer. Une sélection où une seule
 * chanson pèche n'est pas refusée en bloc — on envoie celles qui passent et on
 * dit, **par motif**, ce qui bloque les autres. Un simple « 12 sur 30 »
 * obligerait à rouvrir dix-huit chansons pour deviner laquelle manque de quoi.
 *
 * Aucun filtre sur l'auteur, comme dans `bulkUpdateSongs()` : `songs_update`
 * impose déjà `author_id = auth.uid() or is_admin()`, et le déclencheur
 * `songs_guard_status` interdit à un membre tout statut autre que `draft` ou
 * `pending`. La lecture qui suit ne sert qu'à expliquer, pas à autoriser.
 */
export async function bulkSubmitSongs(ids: string[]): Promise<BulkSubmitResult> {
  const { t } = await getT();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: t('err.signInRequired') };

  if (!Array.isArray(ids) || ids.length === 0) return { ok: false, error: t('err.nothingSelected') };
  if (ids.length > BULK_MAX) return { ok: false, error: t('err.tooManyItems', { max: BULK_MAX }) };

  const { data, error } = await supabase
    .from('songs')
    .select('id, content, video_url, rights_ack, visibility, status')
    .in('id', ids);
  if (error) return { ok: false, error: error.message };

  const ready: string[] = [];
  let blockedPrivate = 0;
  let blockedRights = 0;
  let blockedEmpty = 0;

  for (const song of data ?? []) {
    // déjà dans la file : ni un succès à compter, ni un blocage à signaler
    if (song.status === 'pending') continue;
    if (song.visibility === 'private') {
      blockedPrivate += 1;
      continue;
    }
    if (!song.rights_ack) {
      blockedRights += 1;
      continue;
    }
    if (!song.content.trim() && !(song.video_url ?? '').trim()) {
      blockedEmpty += 1;
      continue;
    }
    ready.push(song.id);
  }

  let submitted = 0;
  if (ready.length) {
    const { data: done, error: upError } = await supabase
      .from('songs')
      .update({ status: 'pending' })
      .in('id', ready)
      .select('id');
    if (upError) return { ok: false, error: upError.message };
    submitted = (done ?? []).length;
  }

  revalidateBoth('/me');
  revalidateBoth('/admin');
  return { ok: true, submitted, blockedPrivate, blockedRights, blockedEmpty };
}
