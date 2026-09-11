'use client';

/** Bouton d'impression : `window.print` n'existe que côté navigateur. */
export default function PrintButton({ label }: { label: string }) {
  return (
    <button className="btn primary" onClick={() => window.print()}>
      ⎙ {label}
    </button>
  );
}
