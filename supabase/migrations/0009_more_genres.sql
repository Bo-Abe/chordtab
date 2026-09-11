-- =====================================================================
--  0009 — genres supplémentaires
-- =====================================================================

/**
 * Neuf genres de plus. La table est éditable depuis /admin/genres, donc ces
 * lignes ne sont qu'un point de départ : un administrateur peut les renommer,
 * les déplacer ou les supprimer sans redéploiement.
 *
 * Codes courts et sans le mot « music » : le code est technique et se retrouve
 * dans les URL de filtre (`/chansons?genre=classical`), le libellé est ce que
 * lit le visiteur. Une fois posé, un code ne bouge plus — le renommer casserait
 * les liens partagés — alors qu'un libellé se corrige librement.
 *
 * `country` est ici un genre musical. Aucune collision avec `songs.country`,
 * qui pointe la table `countries` : deux colonnes, deux tables de référence.
 *
 * Positions entre 60 (Lam) et 999 (Other), par pas de 10, pour laisser de la
 * place à des insertions ultérieures sans renuméroter.
 *
 * `on conflict do nothing` rend la migration rejouable, et respecte un genre
 * que l'administrateur aurait déjà créé à la main sous le même code.
 */
insert into public.genres (code, label, position) values
  ('blues',      'Blues',            70),
  ('soul',       'Soul',             80),
  ('rnb',        'R&B',              90),
  ('country',    'Country',         100),
  ('reggae',     'Reggae',          110),
  ('metal',      'Metal',           120),
  ('electronic', 'Electronic music', 130),
  ('classical',  'Classical music',  140),
  ('world',      'World music',      150),
   ('karaoke',      'Karaoke',      160),
    ('guitare',      'Guitare',      170),
     ('tutorial',      'Tutorial',      180)
on conflict (code) do nothing;
