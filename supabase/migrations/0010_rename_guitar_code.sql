-- =====================================================================
--  0010 — le genre « guitare » prend un code anglais
-- =====================================================================

/**
 * `0009` a posé le code `guitare`, seul code français au milieu de `blues`,
 * `country`, `world` et les autres. Un code n'est pas un libellé : il voyage
 * dans l'URL du filtre (`/chansons?genre=guitare`) et se retrouve dans les
 * liens partagés, les signets et les rapports de Search Console.
 *
 * D'où le moment : tant qu'aucun lien n'a circulé, le renommer ne coûte rien ;
 * plus tard, il casse des adresses. Le libellé suit — `Guitar` — pour la même
 * raison que les autres lignes sont en anglais, et un administrateur peut le
 * changer depuis /admin/genres sans redéploiement. Le code, lui, se fige.
 *
 * **Les chansons suivent toutes seules.** `songs.genre` référence
 * `genres(code)` avec `on update cascade` (voir `0005`) : la base réécrit les
 * lignes concernées. Ne rien faire de plus ici — un `update public.songs`
 * ajouté « par sécurité » s'exécuterait après la cascade et ne trouverait plus
 * aucune ligne à corriger, ce qui donnerait l'illusion d'un filet.
 *
 * Rejouable : au second passage, le `where` ne trouve rien.
 */
update public.genres
   set code  = 'guitar',
       label = 'Guitar'
 where code = 'guitare';
