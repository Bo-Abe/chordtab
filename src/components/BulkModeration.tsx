'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bulkModerate } from '@/app/actions/admin';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';

/**
 * Barre de modération groupée : publier ou dépublier une sélection, avec un
 * motif commun.
 *
 * Le motif est exigé pour une dépublication — il part chez l'auteur, qui doit
 * savoir ce qu'on lui reproche — et facultatif pour une publication. Le bouton
 * est désactivé tant qu'il manque, et son `title` dit pourquoi : un bouton
 * grisé sans explication est une impasse.
 *
 * Dépublier demande confirmation. Publier, non : c'est l'issue attendue de la
 * file d'attente, et une dépublication groupée se rattrape ligne à ligne,
 * péniblement.
 *
 * La déclaration de droits n'apparaît **que si la sélection en contient qui
 * n'en ont pas** : proposer de déclarer ce qui est déjà déclaré n'ajoute qu'une
 * case à ignorer. Elle ne bloque pas la publication — un administrateur peut
 * avoir la preuve ailleurs — mais l'absence est dite, pas seulement suggérée
 * par une pastille rouge en bas d'une ligne.
 */
export default function BulkModeration({
  ids,
  rightsMissing,
  onDone
}: {
  ids: string[];
  /** identifiants des chansons sans déclaration de droits */
  rightsMissing: string[];
  onDone: () => void;
}) {
  const router = useRouter();
  const t = useT();
  const [note, setNote] = useState('');
  const [declare, setDeclare] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const missing = useMemo(() => {
    const set = new Set(rightsMissing);
    return ids.filter((id) => set.has(id)).length;
  }, [ids, rightsMissing]);

  const run = (action: 'publish' | 'unpublish') =>
    startTransition(async () => {
      setError(null);
      setNotice(null);
      const res = await bulkModerate(ids, action, note, declare);
      if (!res.ok) {
        setError(res.error ?? t('common.error'));
        return;
      }
      setNotice(plural(t, res.updated ?? 0, 'bulk.doneOne', 'bulk.doneMany'));
      setNote('');
      setDeclare(false);
      onDone();
      router.refresh();
    });

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <span className="field" style={{ flex: '1 1 280px' }}>
          <label htmlFor="bulk-note">{t('admin.notePlaceholder')}</label>
          <input
            id="bulk-note"
            className="input"
            placeholder={t('admin.notePlaceholder')}
            value={note}
            disabled={pending}
            onChange={(e) => setNote(e.target.value)}
          />
        </span>

        <button className="btn primary" disabled={pending} onClick={() => run('publish')}>
          {t('bulk.publish', { count: ids.length })}
        </button>

        <button
          className="btn danger"
          disabled={pending || !note.trim()}
          title={note.trim() ? undefined : t('admin.noteRequired')}
          onClick={() => {
            if (confirm(t('bulk.confirmUnpublish', { count: ids.length }))) run('unpublish');
          }}
        >
          {t('bulk.unpublish', { count: ids.length })}
        </button>
      </div>

      {/*
        Le texte intégral, pas un libellé abrégé : c'est une affirmation
        juridique posée d'un clic sur toute une sélection. Le compte des
        chansons concernées est dans la même phrase, pour qu'on sache sur quoi
        on s'engage sans recompter les lignes.
      */}
      {missing > 0 && (
        <p className={`note-box${declare ? '' : ' bad'}`} style={{ margin: 0 }}>
          <span
            className="eyebrow k"
            style={declare ? undefined : { color: 'var(--danger)' }}
          >
            {t('bulk.rights')}
          </span>
          <span className="v">
            <label className="check" style={{ margin: 0, alignItems: 'flex-start' }}>
              <input
                type="checkbox"
                checked={declare}
                disabled={pending}
                onChange={(e) => setDeclare(e.target.checked)}
              />
              <span>
                {t('editor.rights')}
                {/* sur sa propre ligne : noyé en fin de paragraphe, le compte
                    se lit comme la suite du texte légal au lieu de dire sur
                    combien de chansons on s'engage */}
                <strong style={{ display: 'block', marginTop: 5 }}>
                  {plural(t, missing, 'bulk.rightsMissingOne', 'bulk.rightsMissingMany')}
                </strong>
              </span>
            </label>
          </span>
        </p>
      )}

      <span className="muted" style={{ fontSize: 12.5 }}>
        {t('bulk.moderationHint')}
      </span>

      {notice && <span className="success" role="status">{notice}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
