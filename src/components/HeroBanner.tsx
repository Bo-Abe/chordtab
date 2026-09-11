import Image from 'next/image';
import { getT } from '@/lib/i18n-server';
import heroFr from '@/assets/hero-fr.jpg';
import heroEn from '@/assets/hero-en.jpg';

/**
 * Bandeau de l'accueil : une photo par langue, le titre étant incrusté dans
 * l'image.
 *
 * Les fichiers vivent dans `src/assets` et non dans `public` : importés, ils
 * passent par `next/image`, qui sert un WebP ou un AVIF à la taille de
 * l'écran et pose lui-même largeur et hauteur. Dans `public`, l'original
 * de 950 ko partirait tel quel à tout le monde, y compris sur un téléphone.
 *
 * `priority` parce que le bandeau est la première chose visible : sans lui
 * l'image est chargée paresseusement et arrive après le reste. `placeholder`
 * affiche en attendant une version floue de quelques octets, incrustée dans
 * le HTML — la place est réservée, la page ne saute pas.
 *
 * `sizes` dit au navigateur la largeur réelle occupée : sans cette
 * indication il suppose la pleine largeur de la fenêtre et télécharge trop
 * grand. Le bandeau est borné par le conteneur, d'où les 1100 px.
 *
 * L'alternative textuelle décrit la scène **et reprend le titre incrusté** :
 * un texte dans une image n'existe ni pour un moteur de recherche, ni pour
 * une synthèse vocale. C'est le prix d'un titre dessiné dans la photo.
 */
export default async function HeroBanner() {
  const { locale, t } = await getT();

  return (
    <figure className="hero-banner">
      <Image
        src={locale === 'fr' ? heroFr : heroEn}
        alt={t('home.bannerAlt')}
        priority
        placeholder="blur"
        sizes="(max-width: 1180px) 100vw, 1100px"
      />
    </figure>
  );
}
