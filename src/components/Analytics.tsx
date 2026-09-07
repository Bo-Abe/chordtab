import Script from 'next/script';

/**
 * Google Analytics 4, **facultatif** : sans `NEXT_PUBLIC_GA_ID` aucun script
 * de mesure n'est chargé et aucune requête ne part vers Google.
 *
 * L'identifiant est validé avant d'être interpolé dans le script — il vient
 * d'une variable d'environnement, pas d'une entrée de visiteur, mais une
 * valeur mal formée injecterait du code dans la page.
 *
 * Attention (CNIL) : en France, un cookie de mesure d'audience non exempté
 * exige le consentement préalable. Activer cette variable sans bandeau de
 * consentement n'est pas conforme.
 */
const GA_ID_RE = /^G-[A-Z0-9]{4,20}$/;

export default function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_ID?.trim();
  if (!id || !GA_ID_RE.test(id)) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
        strategy="afterInteractive"
      />
      <Script id="ga-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true});`}
      </Script>
    </>
  );
}
