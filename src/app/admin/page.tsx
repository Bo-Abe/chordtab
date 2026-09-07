import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { intlLocale, type MessageKey } from '@/lib/i18n';
import ModerationRow from '@/components/ModerationRow';
import type { SongStatus, SongWithAuthor } from '@/lib/types';

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t('admin.title') };
}

const TABS: { key: SongStatus; label: MessageKey }[] = [
  { key: 'pending', label: 'admin.tab.pending' },
  { key: 'published', label: 'admin.tab.published' },
  { key: 'rejected', label: 'admin.tab.rejected' }
];

export default async function AdminPage({
  searchParams
}: {
  searchParams: Promise<{ statut?: string }>;
}) {
  const { statut: statutParam } = await searchParams;
  const { locale, t } = await getT();
  const statut: SongStatus = TABS.some((tab) => tab.key === statutParam)
    ? (statutParam as SongStatus)
    : 'pending';
  const session = await getSessionUser();
  if (!session) redirect('/connexion?next=/admin');
  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('admin.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('songs')
    .select('*, author:profiles!songs_author_id_fkey(id, username, display_name)')
    .eq('status', statut)
    .order('updated_at', { ascending: false })
    .limit(100);

  const songs = (data ?? []) as SongWithAuthor[];

  return (
    <main className="container">
      <h1>{t('admin.title')}</h1>

      <div className="tabs">
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            href={`/admin?statut=${tab.key}`}
            className={statut === tab.key ? 'active' : ''}
          >
            {t(tab.label)}
          </Link>
        ))}
      </div>

      {songs.length === 0 ? (
        <p className="muted">{t('admin.empty')}</p>
      ) : (
        <ul className="list">
          {songs.map((s) => (
            <li key={s.id} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 8 }}>
              <div>
                <Link href={`/chansons/${s.slug}`}><strong>{s.title}</strong></Link>
                {s.artist && <span className="muted"> — {s.artist}</span>}
                <div className="muted">
                  {t('admin.submittedBy', {
                    author: s.author?.display_name || s.author?.username || '—'
                  })}{' '}
                  · {new Date(s.updated_at).toLocaleString(intlLocale(locale))} ·{' '}
                  {s.rights_ack ? t('admin.rightsOk') : t('admin.rightsMissing')}
                </div>
                {s.review_note && (
                  <div className="muted">{t('admin.currentNote')} : {s.review_note}</div>
                )}
              </div>
              <ModerationRow id={s.id} status={s.status} slug={s.slug} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
