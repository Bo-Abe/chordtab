import Link from '@/components/LocaleLink';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { plural } from '@/lib/i18n';
import { normalize, parse } from '@/lib/chordpro';
import Sheet from '@/components/Sheet';
import PrintButton from '@/components/PrintButton';
import type { Playlist, Song } from '@/lib/types';

interface Params {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('playlists').select('name').eq('id', id).maybeSingle();
  return {
    title: data?.name ?? 'Playlist',
    // un recueil est une page de travail, pas une porte d'entrée du site
    robots: { index: false, follow: false }
  };
}

/**
 * Recueil : toutes les partitions de la playlist à la suite, une par page à
 * l'impression.
 *
 * Aucune barre d'outils, aucune transposition : ce qui est imprimé doit être
 * ce qui est écrit. Les réglages de lecture (capo, tonalité, taille) sont des
 * conforts d'écran ; les figer dans un PDF produirait des partitions fausses
 * pour tous ceux à qui on le passe.
 */
export default async function SongbookPage({ params }: Params) {
  const { id } = await params;
  const { t } = await getT();
  const supabase = await createClient();

  const { data: playlistRow } = await supabase
    .from('playlists')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  const playlist = playlistRow as Playlist | null;
  if (!playlist) notFound();

  const { data: itemRows } = await supabase
    .from('playlist_items')
    .select('position, song:songs(*)')
    .eq('playlist_id', id)
    .order('position', { ascending: true });

  const songs = (itemRows ?? [])
    .map((r) => (r as unknown as { song: Song | null }).song)
    .filter((s): s is Song => Boolean(s));

  return (
    <main className="container songbook">
      <header className="songbook-head">
        <div>
          <div className="eyebrow">{t('playlist.songbook')}</div>
          <h1>{playlist.name}</h1>
          <p className="muted">{plural(t, songs.length, 'playlist.track', 'playlist.tracks')}</p>
        </div>
        <div className="row no-print">
          <PrintButton label={t('viewer.print')} />
          <Link className="btn" href={`/playlists/${playlist.id}`}>
            {t('common.back')}
          </Link>
        </div>
      </header>

      {songs.length === 0 ? (
        <p className="muted">{t('playlist.emptyHint')}</p>
      ) : (
        <>
          {/* sommaire : utile à l'écran, et il ouvre le recueil imprimé */}
          <ol className="songbook-toc">
            {songs.map((song, i) => (
              <li key={song.id}>
                <a href={`#s${i + 1}`}>
                  {song.title}
                  {song.artist && <span className="muted"> — {song.artist}</span>}
                </a>
              </li>
            ))}
          </ol>

          {songs.map((song, i) => (
            <section key={song.id} id={`s${i + 1}`} className="songbook-song">
              <h2>
                {song.title}
                {song.artist && <span className="muted"> — {song.artist}</span>}
              </h2>
              {(song.song_key || song.capo > 0) && (
                <p className="muted songbook-meta">
                  {song.song_key && <>{t('badge.key', { value: song.song_key })}</>}
                  {song.song_key && song.capo > 0 && ' · '}
                  {song.capo > 0 && <>{t('badge.capo', { value: song.capo })}</>}
                </p>
              )}
              <Sheet song={parse(normalize(song.content || ''))} />
            </section>
          ))}
        </>
      )}
    </main>
  );
}
