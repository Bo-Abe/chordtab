/**
 * Marque : un fragment de manche — sillet, cordes, deux doigtés — suivi du
 * nom. Dessinée en SVG plutôt qu'en emoji, pour suivre la couleur d'accent
 * et rester nette à toute taille.
 */
export default function BrandMark({ label }: { label: string }) {
  return (
    <>
      <svg
        className="brand-mark"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect x="3" y="3.5" width="18" height="2.4" rx="1" fill="currentColor" />
        <g stroke="currentColor" strokeOpacity=".45" strokeWidth="1">
          <line x1="5.5" y1="5.9" x2="5.5" y2="21" />
          <line x1="9.75" y1="5.9" x2="9.75" y2="21" />
          <line x1="14" y1="5.9" x2="14" y2="21" />
          <line x1="18.25" y1="5.9" x2="18.25" y2="21" />
          <line x1="3" y1="11.5" x2="21" y2="11.5" />
          <line x1="3" y1="16.5" x2="21" y2="16.5" />
        </g>
        <circle cx="9.75" cy="9" r="2.5" fill="var(--accent)" />
        <circle cx="18.25" cy="14" r="2.5" fill="var(--accent)" />
      </svg>
      <span className="brand-name">{wordmark(label)}</span>
    </>
  );
}

/**
 * L'esperluette est mise en italique et en retrait : c'est le geste habituel
 * d'un mot-symbole en deux parties, et il donne au nom un peu d'air. Un nom
 * sans « & » est rendu tel quel — la traduction reste la source de vérité.
 */
function wordmark(label: string) {
  const parts = label.split(' & ');
  if (parts.length !== 2) return label;
  return (
    <>
      {parts[0]}
      <span className="amp"> &amp; </span>
      {parts[1]}
    </>
  );
}
