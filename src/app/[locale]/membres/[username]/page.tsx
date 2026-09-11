import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { alternatesFor, getT } from '@/lib/i18n-server';
import SongCard from '@/components/SongCard';
import Avatar from '@/components/Avatar';
import type { Profile, SongWithAuthor } from '@/lib/types';

interface Params { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Params) {
  const { username } = await params;
  const handle = username.toLowerCase();
  return {
    title: `@${handle}`,
    alternates: await alternatesFor(`/membres/${handle}`)
  };
}

export default async function MemberPage({ params }: Params) {
  const { username } = await params;
  const { t } = await getT();
  const supabase = await createClient();

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.toLowerCase())
    .maybeSingle();
  const profile = profileRow as Profile | null;
  if (!profile) notFound();

  const { data } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)')
    .eq('author_id', profile.id)
    .eq('status', 'published')
    .eq('visibility', 'public')
    .order('published_at', { ascending: false });

  const songs = (data ?? []) as SongWithAuthor[];

  return (
    <main className="container">
      <header className="member-head">
        <Avatar profile={profile} size="lg" />
        <div>
          <h1>{profile.display_name || profile.username}</h1>
          <p className="muted">
            @{profile.username}
            {profile.role === 'admin' && (
              <span className="badge" style={{ marginLeft: 8 }}>{t('badge.admin')}</span>
            )}
          </p>
          {profile.bio && <p>{profile.bio}</p>}
        </div>
      </header>

      <h2>{t('member.publishedSongs')}</h2>
      {songs.length ? (
        <div className="grid">
          {songs.map((s) => (
            <SongCard key={s.id} song={s} />
          ))}
        </div>
      ) : (
        <p className="muted">{t('member.noSongs')}</p>
      )}
    </main>
  );
}
