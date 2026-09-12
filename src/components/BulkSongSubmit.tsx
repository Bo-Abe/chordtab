'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bulkSubmitSongs } from '@/app/actions/songs';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';

/**
 * Envoi groupé à la publication, dans « mon espace ».
 *
 * Séparé de l'édition groupée, et pas un champ de plus dans son formulaire :
 * les deux barres n'ont ni le même verbe ni le même risque. « Appliquer » touche
 * des métadonnées et se corrige d'un second passage ; « envoyer » fait sortir la
 * chanson de chez son auteur pour la mettre sous les yeux d'un modérateur.
 * Mélangées, on enverrait trente chansons en voulant changer un genre.
 *
 * L'action renvoie ce qu'elle a refusé **par motif**, et on l'affiche tel quel :
 * « 12 envoyées » sur une sélection de trente laisse chercher les dix-huit
 * autres à la main.
 */
export default function BulkSongSubmit({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      setBlocked([]);
      const res = await bulkSubmitSongs(ids);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      const reasons: string[] = [];
      if (res.blockedPrivate) {
        reasons.push(
          plural(t, res.blockedPrivate, 'bulk.blockedPrivateOne', 'bulk.blockedPrivateMany')
        );
      }
      if (res.blockedRights) {
        reasons.push(
          plural(t, res.blockedRights, 'bulk.blockedRightsOne', 'bulk.blockedRightsMany')
        );
      }
      if (res.blockedEmpty) {
        reasons.push(
          plural(t, res.blockedEmpty, 'bulk.blockedEmptyOne', 'bulk.blockedEmptyMany')
        );
      }
      setBlocked(reasons);
      setNotice(
        res.submitted
          ? plural(t, res.submitted, 'bulk.submitDoneOne', 'bulk.submitDoneMany')
          : t('bulk.submitNone')
      );
      // la sélection n'est vidée que si tout est parti : sinon on garde les
      // lignes sous les yeux pour corriger ce qui bloque
      if (!reasons.length) onDone();
      router.refresh();
    });

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn primary" disabled={pending} onClick={run}>
          {pending ? t('bulk.submitting') : t('bulk.submit', { count: ids.length })}
        </button>
        <span className="muted" style={{ fontSize: 12.5, flex: '1 1 240px' }}>
          {t('bulk.submitHint')}
        </span>
      </div>

      {notice && <span className="success" role="status">{notice}</span>}

      {blocked.length > 0 && (
        <p className="note-box bad" style={{ margin: 0 }}>
          <span className="eyebrow k" style={{ color: 'var(--danger)' }}>
            {t('bulk.blockedTitle')}
          </span>
          <span className="v">{blocked.join(' ')}</span>
        </p>
      )}

      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
