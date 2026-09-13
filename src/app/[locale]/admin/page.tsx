import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import { signInPath } from '@/lib/locale-path';
import { getViewMode } from '@/lib/view-server';
import { intlLocale, type MessageKey } from '@/lib/i18n';
import { applyFilters, readFilters, type FilterQuery, type Filters } from '@/lib/song-filters';
import { listingToSong } from '@/lib/song-listing';
import { listAuthors } from '@/lib/authors-server';
import { listCountries } from '@/lib/countries-server';
import { listGenres } from '@/lib/genres-server';
import SongFilterBar from '@/components/SongFilterBar';
import ModerationRow from '@/components/ModerationRow';
import SongCard from '@/components/SongCard';
import SongCover from '@/components/SongCover';
import ViewToggle from '@/components/ViewToggle';
import BulkModerationList from '@/components/BulkModerationList';
import type { SongListing, SongStatus } from '@/lib/types';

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
  searchParams: Promise<FilterQuery>;
}) {
  const params = await searchParams;
  const { locale, t } = await getT();
  const view = await getViewMode();
  const statut: SongStatus = TABS.some((tab) => tab.key === params.statut)
    ? (params.statut as SongStatus)
    : 'pending';
  /*
   * Ici `statut` est l'onglet, pas un filtre : il a déjà sa rangée de liens et
   * une valeur par défaut. Le laisser aussi dans les filtres le poserait deux
   * fois sur la requête et ferait croire à « Effacer » qu'il y a toujours
   * quelque chose à effacer.
   */
  const filters: Filters = { ...readFilters(params), statut: '' };

  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/admin'));
  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('admin.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

  const supabase = await createClient();
  const [countries, genres, authors] = await Promise.all([
    listCountries(),
    listGenres(),
    // pas seulement les déposants déjà publiés : la file d'attente est faite
    // de ceux dont rien ne l'est encore
    listAuthors(supabase, { publicOnly: false })
  ]);

  let query = supabase
    .from('songs_listing')
    .select('*', { count: 'exact' })
    .eq('status', statut);
  query = applyFilters(query, filters);
  const { data, count } = await query.order('updated_at', { ascending: false }).limit(100);

  const songs = (data ?? []) as SongListing[];

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('admin.queue')}</div>
          <h1>{t('admin.title')}</h1>
        </div>
        <div className="stack" style={{ gap: 10, alignItems: 'flex-end' }}>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <Link className="btn" href="/admin/membres">{t('members.cta')}</Link>
            <Link className="btn" href="/admin/genres">{t('genres.cta')}</Link>
            <Link className="btn" href="/admin/pays">{t('countries.cta')}</Link>
            <Link className="btn" href="/admin/import">{t('import.cta')}</Link>
          </div>
          <p className="muted" style={{ margin: 0, maxWidth: 300, fontSize: 13 }}>{t('admin.reasonHint')}</p>
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="tabs" style={{ marginBottom: 0, flex: 1 }}>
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
        <div style={{ paddingBottom: 8 }}>
          <ViewToggle mode={view} />
        </div>
      </div>

      <SongFilterBar
        base="/admin"
        filters={filters}
        countries={countries}
        genres={genres}
        authors={authors}
        show={{ auteur: true, tab: true }}
        hidden={{ statut }}
        total={count ?? 0}
        view={view}
      />

      {songs.length === 0 ? (
        <p className="muted" style={{ marginTop: 22 }}>{t('admin.empty')}</p>
      ) : view === 'cards' ? (
        <div className="grid" style={{ marginTop: 22 }}>
          {songs.map((s) => (
            <div key={s.id} className="stack" style={{ gap: 10 }}>
              <SongCard song={listingToSong(s)} showStatus />
              <div className="d muted" style={{ fontSize: 12.5 }}>
                {/* deja publiee une fois : c'est une revision, pas une nouveaute */}
                {s.published_at && <span className="badge pending">{t('admin.revision')}</span>}{' '}
                {t('admin.submittedBy', { author: s.author_name || s.author_username || '—' })}
                {' · '}
                <span className={s.rights_ack ? 'success' : 'error'}>
                  {s.rights_ack ? t('admin.rightsOk') : t('admin.rightsMissing')}
                </span>
              </div>
              <ModerationRow id={s.id} status={s.status} slug={s.slug} featured={!!s.featured_at} />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ marginTop: 22 }}>
          <BulkModerationList
            rightsMissing={songs.filter((s) => !s.rights_ack).map((s) => s.id)}
            rows={songs.map((s) => ({
              id: s.id,
              title: s.title,
              className: 'top admin-row',
              cells: (
                <>
                  <SongCover song={s} size="thumb" />
                  <div className="stack" style={{ gap: 12 }}>
                    <div>
                      <div className="row" style={{ gap: 10 }}>
                        <Link className="t" href={`/chansons/${s.slug}`}>{s.title}</Link>
                        {s.artist && <span className="d">{s.artist}</span>}
                        {/* en lot on publie sans ouvrir : la visibilité doit se
                            voir, sinon on publie une chanson qui restera cachée */}
                        {s.visibility === 'private' && (
                          <span className="badge private">{t('badge.private')}</span>
                        )}
                      </div>
                      <div className="d" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 4 }}>
                        {s.published_at && (
                          <span className="badge pending">{t('admin.revision')}</span>
                        )}
                        <span>
                          {t('admin.submittedBy', { author: s.author_name || s.author_username || '—' })}
                        </span>
                        <span className="mono">{new Date(s.updated_at).toLocaleString(intlLocale(locale))}</span>
                        <span className={s.rights_ack ? 'success' : 'error'}>
                          {s.rights_ack ? t('admin.rightsOk') : t('admin.rightsMissing')}
                        </span>
                      </div>
                      {s.review_note && (
                        <div className="note-box">
                          <span className="eyebrow k">{t('admin.currentNote')}</span>
                          <span className="v">{s.review_note}</span>
                        </div>
                      )}
                    </div>
                    <ModerationRow id={s.id} status={s.status} slug={s.slug} featured={!!s.featured_at} />
                  </div>
                </>
              )
            }))}
          />
        </div>
      )}
    </main>
  );
}
