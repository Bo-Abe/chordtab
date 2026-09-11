-- =====================================================================
--  0008 — `has_tab` : « cette chanson est-elle vraiment transcrite ? »
-- =====================================================================
--  `0007` cherchait une tablature à six cordes (`e|---3--`). Ce n'est pas la
--  question utile sur ce catalogue : les chansons y sont écrites en ChordPro,
--  accords entre crochets collés aux paroles, et aucune des 29 chansons ne
--  contenait de tablature au sens strict. Le champ répondait donc « non »
--  partout, y compris sur des partitions complètes.
--
--  La question posée devient : le contenu est-il une vraie transcription, ou
--  une simple demande ?
--
--  Deux formes comptent :
--    · du ChordPro — au moins 10 accords entre crochets ;
--    · un bloc de tablature explicite, `{sot}` / `{start_of_tab}`.
--
--  Pourquoi **compter** au lieu de détecter : le gabarit posé sur une chanson
--  vide contient lui aussi des accords d'exemple. Chercher la simple présence
--  de crochets aurait annoncé comme transcrites toutes les chansons que
--  personne n'a encore écrites.
--
--  Pourquoi **10**. Mesure du catalogue, pas intuition :
--
--      accords   longueur      contenu
--      ------- ----------      ----------------------------------------
--            0    2–22 car.    coquilles vides
--            4   28–39 car.    reste d'un vieux gabarit
--            8  157–195 car.   gabarit « requested », mot pour mot
--      10–120  664–4404 car.   vraies transcriptions
--
--  L'ancien gabarit apportait exactement 8 accords ; la plus courte
--  transcription réelle en comptait 10. Le seuil tombe dans l'intervalle. Il
--  reste bas : une chanson réellement écrite dépasse 10 accords sans effort,
--  même avec trois accords répétés.
--
--  `regexp_split_to_array` est immuable, donc utilisable dans une expression
--  de colonne générée ; découper sur le motif et retirer 1 donne le nombre
--  d'occurrences.
--
--  Une expression générée ne se modifie pas : il faut supprimer la colonne et
--  la recréer. Aucune donnée n'est perdue, elle est dérivée de `content`. La
--  vue tombe avant la colonne, puisqu'elle en dépend.
--
--  À garder identique à `hasTab()` dans `src/lib/chordpro.ts`.
-- =====================================================================

drop view if exists public.songs_listing;

alter table public.songs drop column if exists has_tab;

alter table public.songs
  add column has_tab boolean
  generated always as (
    coalesce(
      content ~* '\{\s*(sot|start_of_tab)\s*\}'
      or array_length(
           regexp_split_to_array(content, '\[[A-G][^\]]{0,9}\]'),
           1
         ) - 1 >= 10,
      false
    )
  ) stored;

-- Index partiel : on cherche les chansons **transcrites**, jamais l'inverse.
create index if not exists songs_has_tab_idx
  on public.songs (has_tab)
  where has_tab;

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
