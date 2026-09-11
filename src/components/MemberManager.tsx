'use client';

import { useState, useTransition } from 'react';
import Link from '@/components/LocaleLink';
import { useRouter } from 'next/navigation';
import { setUserRole } from '@/app/actions/admin';
import Avatar from './Avatar';
import { useT } from './I18nProvider';
import type { Profile } from '@/lib/types';

export type MemberRow = Pick<
  Profile,
  'id' | 'username' | 'display_name' | 'role' | 'avatar_url'
> & { created_at: string };

/**
 * Promouvoir ou rétrograder un membre.
 *
 * L'administrateur connecté voit son propre bouton désactivé : se retirer son
 * rôle fermerait la porte de l'intérieur. L'action refuse de son côté, le
 * bouton grisé n'est que la politesse — un client peut appeler la Server
 * Action sans passer par lui.
 *
 * Aucune adresse e-mail ici : elles vivent dans `auth.users`, hors de portée
 * d'une session normale. On identifie un membre par son pseudo.
 */
export default function MemberManager({
  members,
  currentUserId
}: {
  members: MemberRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = (member: MemberRow) =>
    startTransition(async () => {
      setError(null);
      const next = member.role === 'admin' ? 'user' : 'admin';
      if (
        next === 'admin' &&
        !confirm(t('members.confirmPromote', { name: member.display_name || member.username }))
      ) {
        return;
      }
      const res = await setUserRole(member.id, next);
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  if (members.length === 0) {
    return <p className="muted">{t('members.empty')}</p>;
  }

  return (
    <div className="stack">
      {error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      <div className="stack-rows">
        {members.map((member) => {
          const name = member.display_name || member.username;
          const isSelf = member.id === currentUserId;
          return (
            <div
              key={member.id}
              className="stack-row"
              style={{ gridTemplateColumns: '30px minmax(0, 1fr) auto' }}
            >
              <Avatar profile={member} />

              <div className="stack" style={{ gap: 3, minWidth: 0 }}>
                <span className="row" style={{ gap: 8 }}>
                  <Link className="t" href={`/membres/${member.username}`}>
                    {name}
                  </Link>
                  {member.role === 'admin' && (
                    <span className="badge published">{t('members.admin')}</span>
                  )}
                  {isSelf && <span className="badge">{t('members.you')}</span>}
                </span>
                <span className="muted mono" style={{ fontSize: 12.5 }}>
                  @{member.username}
                </span>
              </div>

              <div className="row" style={{ gap: 7 }}>
                <button
                  className={`btn sm${member.role === 'admin' ? '' : ' primary'}`}
                  disabled={pending || isSelf}
                  aria-pressed={member.role === 'admin'}
                  title={isSelf ? t('members.selfHint') : undefined}
                  onClick={() => toggle(member)}
                >
                  {member.role === 'admin' ? t('members.demote') : t('members.promote')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
