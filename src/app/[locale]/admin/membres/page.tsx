import Link from '@/components/LocaleLink';
import { redirect } from 'next/navigation';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n-server';
import MemberManager, { type MemberRow } from '@/components/MemberManager';
import { signInPath } from '@/lib/locale-path';

export async function generateMetadata() {
  const { t } = await getT();
  // outillage interne : jamais indexé
  return { title: t('members.title'), robots: { index: false, follow: false } };
}

/** Au-delà, la recherche devient le seul chemin raisonnable. */
const PAGE_MAX = 200;

export default async function MembersPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q: rawQ } = await searchParams;
  const { locale, t } = await getT();
  const session = await getSessionUser();
  if (!session) redirect(signInPath(locale, '/admin/membres'));

  if (session.profile?.role !== 'admin') {
    return (
      <main className="container">
        <h1>{t('members.title')}</h1>
        <p className="error">{t('admin.forbidden')}</p>
      </main>
    );
  }

  const q = (rawQ ?? '').trim().slice(0, 60);

  const supabase = await createClient();
  let query = supabase
    .from('profiles')
    .select('id, username, display_name, role, avatar_url, created_at')
    // les administrateurs d'abord : c'est la question qu'on vient poser
    .order('role', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(PAGE_MAX);

  if (q) {
    // `%` et `,` cassent le filtre PostgREST : ils sont retirés, pas échappés
    const needle = q.replace(/[%,()]/g, ' ').trim();
    if (needle) query = query.or(`username.ilike.%${needle}%,display_name.ilike.%${needle}%`);
  }

  const { data } = await query;
  const members = (data ?? []) as MemberRow[];
  const admins = members.filter((m) => m.role === 'admin').length;

  return (
    <main className="container">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('admin.title')}</div>
          <h1>{t('members.title')}</h1>
        </div>
        <Link className="btn" href="/admin">
          {t('import.backToQueue')}
        </Link>
      </div>

      <p className="muted" style={{ maxWidth: 640 }}>
        {t('members.intro')}
      </p>

      <form className="row" method="get" style={{ margin: '0 0 18px' }}>
        <label className="visually-hidden" htmlFor="m-q">
          {t('members.search')}
        </label>
        <input
          id="m-q"
          name="q"
          className="input"
          style={{ maxWidth: 280 }}
          placeholder={t('members.search')}
          defaultValue={q}
        />
        <button className="btn" type="submit">
          {t('filter.apply')}
        </button>
        {q && (
          <Link className="btn sm" href="/admin/membres">
            {t('filter.reset')}
          </Link>
        )}
        <span className="muted" style={{ fontSize: 13 }}>
          {t('members.count', { count: members.length, admins })}
        </span>
      </form>

      <MemberManager members={members} currentUserId={session.user.id} />
    </main>
  );
}
