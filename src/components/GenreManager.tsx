'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createGenre, deleteGenre, updateGenre } from '@/app/actions/genres';
import { slugifyCode } from '@/lib/slug';
import { useT } from './I18nProvider';
import type { Genre } from '@/lib/types';

/** Un seul libellé par genre : rien à traduire, contrairement aux provenances. */
export default function GenreManager({ genres }: { genres: Genre[] }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [label, setLabel] = useState('');
  const [rows, setRows] = useState(genres);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  const patch = (code: string, change: Partial<Genre>) =>
    setRows((prev) => prev.map((g) => (g.code === code ? { ...g, ...change } : g)));

  return (
    <div className="stack">
      <div className="card stack" style={{ gap: 12 }}>
        <div className="eyebrow">{t('genres.addTitle')}</div>
        <div className="row">
          <span className="field" style={{ flex: '1 1 220px' }}>
            <label htmlFor="g-new">{t('genres.label')}</label>
            <input
              id="g-new"
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </span>
          <button
            className="btn primary"
            disabled={pending || !label.trim()}
            onClick={() =>
              run(async () => {
                const res = await createGenre({ label });
                if (res.ok) setLabel('');
                return res;
              })
            }
          >
            {t('common.create')}
          </button>
        </div>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {t('countries.codeHint', { code: slugifyCode(label) || '…' })}
        </span>
      </div>

      {error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      <div className="stack-rows">
        {rows.map((g) => (
          <div key={g.code} className="stack-row" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
            <div className="row">
              <span className="mono muted" style={{ minWidth: 96, fontSize: 12.5 }}>
                {g.code}
              </span>

              <label className="visually-hidden" htmlFor={`gl-${g.code}`}>
                {t('genres.label')}
              </label>
              <input
                id={`gl-${g.code}`}
                className="input sm"
                style={{ width: 200 }}
                value={g.label}
                disabled={pending}
                onChange={(e) => patch(g.code, { label: e.target.value })}
              />

              <label className="visually-hidden" htmlFor={`gp-${g.code}`}>
                {t('countries.position')}
              </label>
              <input
                id={`gp-${g.code}`}
                className="input sm"
                type="number"
                style={{ width: 78 }}
                value={g.position}
                disabled={pending}
                onChange={(e) => patch(g.code, { position: Number(e.target.value) || 0 })}
              />

              <span style={{ flex: 1 }} />

              <button
                className="btn sm"
                disabled={pending}
                onClick={() => run(() => updateGenre(g.code, { label: g.label, position: g.position }))}
              >
                {t('common.save')}
              </button>
              <button
                className="btn sm danger"
                disabled={pending}
                onClick={() => {
                  if (!confirm(t('genres.confirmDelete', { name: g.label }))) return;
                  run(() => deleteGenre(g.code));
                }}
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        ))}
      </div>

      <p className="muted" style={{ maxWidth: 640, fontSize: 13 }}>
        {t('genres.deleteHint')}
      </p>
    </div>
  );
}
