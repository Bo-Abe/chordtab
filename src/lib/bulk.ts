/**
 * Plafond d'une action groupée, partagé par les écrans et par les Server
 * Actions qui les servent.
 *
 * Il vit ici et non dans un fichier `'use server'` : ceux-là n'exportent que
 * des fonctions asynchrones, une constante y casse la compilation. Et le
 * partager évite d'avoir deux nombres à tenir d'accord — l'écran qui laisse
 * cocher 300 lignes et l'action qui en refuse 200.
 *
 * Au-delà, ce n'est plus un écran mais un script.
 */
export const BULK_MAX = 200;
