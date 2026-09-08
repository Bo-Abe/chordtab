'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createCountry, deleteCountry, updateCountry } from '@/app/actions/countries';
import { slugifyCode } from '@/lib/countries';
import { useT } from './I18nProvider';
import type { Country } from '@/lib/types';

/** Chaque ligne est modifiable sur place ; le code, lui, est définitif. */
export default function CountryManager({ countries }: { countries: Country[] }) {
  const router = useRouter();
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [newFr, setNewFr] = useState('');
  const [newEn, setNewEn] = useState('');
  const [rows, setRows] = useState(countries);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? t('common.error'));
      else router.refresh();
    });

  const patch = (code: string, change: Partial<Country>) =>
    setRows((prev) => prev.map((c) => (c.code === code ? { ...c, ...change } : c)));

  const add = () =>
    run(async () => {
      const res = await createCountry({ labelFr: newFr, labelEn: newEn });
      if (res.ok) {
        setNewFr('');
        setNewEn('');
      }
      return res;
    });

  return (
    <div className="stack">
      <div className="card stack" style={{ gap: 12 }}>
        <div className="eyebrow">{t('countries.addTitle')}</div>
        <div className="row">
          <span className="field" style={{ flex: '1 1 180px' }}>
            <label htmlFor="c-new-fr">{t('countries.labelFr')}</label>
            <input
              id="c-new-fr"
              className="input"
              value={newFr}
              onChange={(e) => setNewFr(e.target.value)}
            />
          </span>
          <span className="field" style={{ flex: '1 1 180px' }}>
            <label htmlFor="c-new-en">{t('countries.labelEn')}</label>
            <input
              id="c-new-en"
              className="input"
              value={newEn}
              onChange={(e) => setNewEn(e.target.value)}
            />
          </span>
          <button
            className="btn primary"
            disabled={pending || !newFr.trim() || !newEn.trim()}
            onClick={add}
          >
            {t('common.create')}
          </button>
        </div>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {t('countries.codeHint', { code: slugifyCode(newFr) || '…' })}
        </span>
      </div>

      {error && (
        <p className="error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      )}

      <div className="stack-rows">
        {rows.map((c) => (
          <div
            key={c.code}
            className="stack-row"
            style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}
          >
            <div className="row">
              <span className="mono muted" style={{ minWidth: 96, fontSize: 12.5 }}>
                {c.code}
              </span>

              <label className="visually-hidden" htmlFor={`fr-${c.code}`}>
                {t('countries.labelFr')}
              </label>
              <input
                id={`fr-${c.code}`}
                className="input sm"
                style={{ width: 170 }}
                value={c.label_fr}
                disabled={pending}
                onChange={(e) => patch(c.code, { label_fr: e.target.value })}
              />

              <label className="visually-hidden" htmlFor={`en-${c.code}`}>
                {t('countries.labelEn')}
              </label>
              <input
                id={`en-${c.code}`}
                className="input sm"
                style={{ width: 170 }}
                value={c.label_en}
                disabled={pending}
                onChange={(e) => patch(c.code, { label_en: e.target.value })}
              />

              <label className="visually-hidden" htmlFor={`pos-${c.code}`}>
                {t('countries.position')}
              </label>
              <input
                id={`pos-${c.code}`}
                className="input sm"
                type="number"
                style={{ width: 78 }}
                value={c.position}
                disabled={pending}
                onChange={(e) => patch(c.code, { position: Number(e.target.value) || 0 })}
              />

              <span style={{ flex: 1 }} />

              <button
                className="btn sm"
                disabled={pending}
                onClick={() =>
                  run(() =>
                    updateCountry(c.code, {
                      labelFr: c.label_fr,
                      labelEn: c.label_en,
                      position: c.position
                    })
                  )
                }
              >
                {t('common.save')}
              </button>
              <button
                className="btn sm danger"
                disabled={pending}
                onClick={() => {
                  if (!confirm(t('countries.confirmDelete', { name: c.label_fr }))) return;
                  run(() => deleteCountry(c.code));
                }}
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        ))}
      </div>

      <p className="muted" style={{ maxWidth: 640, fontSize: 13 }}>
        {t('countries.deleteHint')}
      </p>
    </div>
  );
}
