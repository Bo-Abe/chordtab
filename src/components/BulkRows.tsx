'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { plural } from '@/lib/i18n';
import { useT } from './I18nProvider';

export interface BulkRow {
  id: string;
  /** titre lisible : il nomme la case à cocher pour un lecteur d'écran */
  title: string;
  /** classes ajoutées à `.stack-row` pour cette ligne */
  className?: string;
  /** cellules de la ligne, rendues côté serveur */
  cells: ReactNode;
}

/**
 * Sélection multiple sur une liste de lignes.
 *
 * Le composant possède la ligne (`.stack-row`) et pose la case ; le serveur ne
 * fournit que les **cellules**. Rendre la ligne entière côté serveur aurait
 * obligé à la ré-ouvrir ici pour y glisser la case, ou à empiler un conteneur
 * de plus qui aurait cassé la grille.
 *
 * La barre d'actions est un `children` en fonction : elle reçoit la sélection
 * et de quoi la vider. Chaque écran décide ce qu'il en fait — éditer en lot ici,
 * modérer là — sans que la mécanique de sélection soit écrite deux fois.
 *
 * Les cellules traversent la frontière serveur / client comme n'importe quel
 * `ReactNode` : elles restent rendues sur le serveur, seule la case est du
 * client.
 */
export default function BulkRows({
  rows,
  children
}: {
  rows: BulkRow[];
  children: (selected: string[], clear: () => void) => ReactNode;
}) {
  const t = useT();
  const [picked, setPicked] = useState<Set<string>>(new Set());

  // une ligne disparue (suppression, changement de filtre) ne doit pas rester
  // dans la sélection et partir dans l'action suivante
  const selected = useMemo(
    () => rows.map((r) => r.id).filter((id) => picked.has(id)),
    [rows, picked]
  );

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const clear = () => setPicked(new Set());
  const all = rows.length > 0 && selected.length === rows.length;

  return (
    <div className="bulk">
      <div className="bulk-head">
        <label className="check" style={{ margin: 0 }}>
          <input
            type="checkbox"
            checked={all}
            // ni tout ni rien : l'état indéterminé dit que la case ne reflète
            // pas l'ensemble des lignes
            ref={(el) => {
              if (el) el.indeterminate = selected.length > 0 && !all;
            }}
            onChange={() => (all ? clear() : setPicked(new Set(rows.map((r) => r.id))))}
          />
          <span>{t('bulk.selectAll')}</span>
        </label>
        <span className="muted" style={{ fontSize: 13 }} aria-live="polite">
          {plural(t, selected.length, 'bulk.selectedOne', 'bulk.selectedMany')}
        </span>
      </div>

      {selected.length > 0 && (
        <div className="bulk-bar">{children(selected, clear)}</div>
      )}

      <div className="stack-rows bulk-list">
        {rows.map((row) => (
          <div
            key={row.id}
            className={`stack-row${row.className ? ` ${row.className}` : ''}${
              picked.has(row.id) ? ' picked' : ''
            }`}
          >
            <input
              type="checkbox"
              className="bulk-pick"
              checked={picked.has(row.id)}
              aria-label={t('bulk.pick', { title: row.title })}
              onChange={() => toggle(row.id)}
            />
            {row.cells}
          </div>
        ))}
      </div>
    </div>
  );
}
