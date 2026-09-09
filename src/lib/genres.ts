/**
 * Genre musical. Même principe que la provenance : la liste vit en base
 * (`genres`) et un administrateur la met à jour depuis /admin/genres, sans
 * redéploiement.
 *
 * Un seul libellé, volontairement non traduit — « Pop/Rock », « Lamvong » ou
 * « Chachacha » s'écrivent pareil en français et en anglais.
 */

export { CODE_RE, slugifyCode } from './slug';

/** Genre pré-sélectionné à la création d'une chanson. */
export const DEFAULT_GENRE = 'other';

/** Provenance pré-sélectionnée à la création d'une chanson. */
export const DEFAULT_COUNTRY = 'thailande';
