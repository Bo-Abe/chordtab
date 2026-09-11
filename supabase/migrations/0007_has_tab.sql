-- =====================================================================
--  0007 — « cette chanson contient-elle une tablature ? »
-- =====================================================================
--  Le champ est une **colonne générée**, pas une case à cocher.
--
--  Une case à cocher dérive : on la coche, on réécrit le contenu, la case
--  reste cochée et le catalogue annonce une tablature qui n'existe plus.
--  Ici la valeur est recalculée par la base à chaque écriture du contenu,
--  quel que soit le chemin d'entrée — éditeur, import YouTube en lot, ou
--  requête directe. Elle ne peut pas mentir.
--
--  La règle de détection reproduit celle de l'analyseur ChordPro
--  (`src/lib/chordpro.ts`, `hasTab()`) :
--    · une directive `{sot}` / `{start_of_tab}` ;
--    · une ligne qui commence par une corde suivie d'une barre — `e|`, `B|`,
--      `G|`, `D|`, `A|`, `E|` ;
--    · une ligne qui commence par une barre suivie d'un tiret ou d'un
--      chiffre — `|---`, `|5-`.
--
--  Les deux implémentations doivent rester identiques : toucher l'une sans
--  l'autre ferait diverger l'affichage de la partition et le filtre du
--  catalogue.
-- =====================================================================

alter table public.songs
  add column if not exists has_tab boolean
  generated always as (
    coalesce(
      content ~* '\{\s*(sot|start_of_tab)\s*\}'
      or content ~ '(?m)^[ \t]*[eEBGDA]\|'
      or content ~ '(?m)^[ \t]*\|[-0-9]',
      false
    )
  ) stored;

-- Index partiel : on cherche les chansons **avec** tablature, jamais l'inverse.
create index if not exists songs_has_tab_idx
  on public.songs (has_tab)
  where has_tab;

-- ---------------------------------------------------------------- la vue
-- `songs_listing` fige la liste des colonnes de `songs` au moment de sa
-- création : `s.*` ne ramasse pas une colonne ajoutée après coup. Il faut donc
-- la recréer pour que `has_tab` arrive jusqu'au catalogue.
drop view if exists public.songs_listing;
create view public.songs_listing
with (security_invoker = true)
as
select
  s.*,
  p.username        as author_username,
  p.display_name    as author_name,
  c.label_fr        as country_fr,
  c.label_en        as country_en,
  g.label           as genre_label,
  coalesce(v.n, 0)  as likes_count
from public.songs s
join public.profiles p on p.id = s.author_id
left join public.countries c on c.code = s.country
left join public.genres g on g.code = s.genre
left join (
  select song_id, count(*)::int as n
    from public.song_likes
   group by song_id
) v on v.song_id = s.id;

grant select on public.songs_listing to anon, authenticated;
