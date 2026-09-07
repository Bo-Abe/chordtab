/**
 * Avatar généré : tant que l'envoi de photo n'est pas ouvert, chaque membre
 * reçoit une image déterministe dérivée de son pseudo (ou de son nom). Même
 * graine ⇒ même avatar, sans rien stocker et sans requête réseau.
 */

/** Hachage 32 bits stable (FNV-1a), volontairement simple et reproductible. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** « Jean Dupont » → « JD », « thibaud » → « TH », vide → « ? ». */
export function initialsFrom(name: string | null | undefined): string {
  const words = (name ?? '')
    .replace(/[_\-.]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toLocaleUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toLocaleUpperCase();
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!
  );
}

/**
 * SVG carré 100×100 : dégradé et décor géométrique tirés de la graine,
 * initiales par-dessus.
 */
export function avatarSVG(seed: string, name?: string | null): string {
  const h = hash(seed || 'anonyme');
  const hue = h % 360;
  const hue2 = (hue + 38 + (h % 40)) % 360;
  const initials = initialsFrom(name || seed);

  /* trois formes placées d'après les bits du hachage : assez pour que deux
     avatars de même teinte restent distinguables */
  const shapes = [
    `<circle cx="${18 + (h % 12)}" cy="${16 + ((h >> 3) % 14)}" r="${20 + ((h >> 6) % 12)}" fill="#fff" fill-opacity="0.13"/>`,
    `<circle cx="${76 + ((h >> 9) % 14)}" cy="${82 + ((h >> 12) % 12)}" r="${24 + ((h >> 15) % 14)}" fill="#000" fill-opacity="0.12"/>`,
    (h >> 18) % 2
      ? `<rect x="${58 + ((h >> 20) % 14)}" y="${-6 + ((h >> 22) % 12)}" width="34" height="34" rx="8" fill="#fff" fill-opacity="0.10" transform="rotate(${(h >> 24) % 45} 75 10)"/>`
      : `<circle cx="${70 + ((h >> 20) % 16)}" cy="${14 + ((h >> 22) % 12)}" r="16" fill="#fff" fill-opacity="0.10"/>`
  ].join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" role="img" aria-label="${escapeXml(initials)}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="hsl(${hue} 64% 46%)"/>
      <stop offset="1" stop-color="hsl(${hue2} 58% 26%)"/>
    </linearGradient>
    <clipPath id="c"><rect width="100" height="100" rx="14"/></clipPath>
  </defs>
  <g clip-path="url(#c)">
    <rect width="100" height="100" fill="url(#g)"/>
    ${shapes}
    <text x="50" y="50" text-anchor="middle" dominant-baseline="central"
      font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
      font-size="${initials.length > 1 ? 40 : 46}" font-weight="700" fill="#fff" fill-opacity="0.94"
      letter-spacing="1">${escapeXml(initials)}</text>
  </g>
</svg>`;
}

/** URL utilisable directement dans `<img src>`, sans requête réseau. */
export function avatarDataUri(seed: string, name?: string | null): string {
  return `data:image/svg+xml,${encodeURIComponent(avatarSVG(seed, name))}`;
}

/**
 * Source d'avatar d'un profil : la photo envoyée si un jour il y en a une,
 * sinon l'avatar généré.
 */
export function profileAvatar(profile: {
  id?: string | null;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}): string {
  if (profile.avatar_url) return profile.avatar_url;
  const seed = profile.username || profile.id || 'anonyme';
  return avatarDataUri(seed, profile.display_name || profile.username || seed);
}
