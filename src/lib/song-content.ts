/**
 * Contenu posé sur une chanson créée par l'import YouTube.
 *
 * L'import n'apporte que des métadonnées — titre, artiste, lien vidéo. Laisser
 * `content` vide donnait une page de lecture muette, où rien ne disait que la
 * grille restait à écrire ni qui pouvait s'en charger. Ce texte le dit, et il
 * est adressé au visiteur autant qu'à l'auteur : c'est un appel à contribution,
 * pas un pense-bête interne.
 *
 * **En anglais, et non traduit.** `songs.content` est une colonne unique, lue
 * par les visiteurs français comme anglais ; il n'existe pas de version par
 * langue à choisir. Le traduire selon la langue de l'administrateur au moment
 * de l'import donnerait un catalogue moitié français moitié anglais, au hasard
 * de qui a cliqué.
 *
 * **Aucun accord entre crochets, volontairement.** `songs.has_tab` est une
 * colonne générée qui compte les accords ChordPro : un gabarit qui en
 * contiendrait ferait annoncer « transcrite » une chanson que personne n'a
 * écrite. Voir « Cette chanson est-elle vraiment transcrite ? » dans le README.
 *
 * Il vit dans un module ordinaire parce qu'un fichier `'use server'` n'exporte
 * que des fonctions asynchrones — même raison que `BULK_MAX`.
 */
export const IMPORTED_SONG_CONTENT =
  'Tablature (chordpro format) & lyrics requested, please edit this song and update with your tab.';
