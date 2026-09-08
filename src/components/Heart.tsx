/**
 * Cœur du « j'aime ». Décoratif : le sens est toujours porté par le texte à
 * côté ou par le nom accessible du bouton, jamais par le seul picto.
 */
export default function Heart({ filled = false, size = 14 }: { filled?: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ verticalAlign: '-0.14em' }}
    >
      <path d="M10 16.6 3.9 10.7a3.9 3.9 0 0 1 0-5.5 3.9 3.9 0 0 1 5.5 0l.6.6.6-.6a3.9 3.9 0 0 1 5.5 0 3.9 3.9 0 0 1 0 5.5Z" />
    </svg>
  );
}
