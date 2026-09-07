import { profileAvatar } from '@/lib/avatar';

interface Props {
  profile: {
    id?: string | null;
    username?: string | null;
    display_name?: string | null;
    avatar_url?: string | null;
  };
  /** `sm` : barre de navigation · `lg` : page membre */
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Avatar d'un membre. Aucun placeholder textuel : l'image générée fait déjà
 * office de repli, donc le rendu est le même partout.
 */
export default function Avatar({ profile, size = 'sm', className }: Props) {
  const src = profileAvatar(profile);
  const classes = ['avatar', size === 'lg' ? 'lg' : '', className].filter(Boolean).join(' ');

  return (
    // SVG en data-URI ou image de Storage : next/image n'apporterait rien.
    // eslint-disable-next-line @next/next/no-img-element
    <img className={classes} src={src} alt="" width={size === 'lg' ? 96 : 30} height={size === 'lg' ? 96 : 30} />
  );
}
