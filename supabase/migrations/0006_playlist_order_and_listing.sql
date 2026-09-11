-- =====================================================================
--  0006 — playlists : réordonnancement atomique et vue de liste
-- =====================================================================
--  Deux manques de la première version :
--
--  1. réordonner se faisait par deux `update` successifs côté application.
--     Un échec entre les deux laissait deux morceaux à la même position.
--     `reorder_playlist` écrit tout l'ordre en une seule instruction.
--
--  2. afficher une playlist demandait une requête par information (nom,
--     nombre de morceaux, vignette). `playlists_listing` les réunit, ce qui
--     rend la page « playlists publiques » possible en une requête.
--
--  Aucune des deux n'est `security definer` : les règles RLS de
--  `playlists` / `playlist_items` s'appliquent avec l'identité de l'appelant.
-- =====================================================================

-- ------------------------------------------------- ordre en une instruction
--
-- `p_song_ids` est l'ordre voulu, du premier au dernier. Les morceaux absents
-- du tableau gardent leur position : la fonction ne sert qu'à appliquer un
-- glisser-déposer, pas à retirer quoi que ce soit.
--
create or replace function public.reorder_playlist(p_playlist uuid, p_song_ids uuid[])
returns void
language plpgsql
set search_path = public
as $$
begin
  if p_song_ids is null or array_length(p_song_ids, 1) is null then
    return;
  end if;

  update public.playlist_items pi
     set position = wanted.ord - 1
    from unnest(p_song_ids) with ordinality as wanted(song_id, ord)
   where pi.playlist_id = p_playlist
     and pi.song_id = wanted.song_id;
end;
$$;

grant execute on function public.reorder_playlist(uuid, uuid[]) to authenticated;

-- ----------------------------------------------------------- vue de liste
--
-- La vignette est celle de la première chanson de la playlist qui porte une
-- vidéo — pas forcément la première chanson : une playlist dont le morceau
-- d'ouverture n'a pas de vidéo mérite quand même une image.
--
drop view if exists public.playlists_listing;
create view public.playlists_listing
with (security_invoker = true)
as
select p.*,
       pr.username     as owner_username,
       pr.display_name as owner_name,
       coalesce(i.n, 0) as items_count,
       i.cover_video_url,
       i.first_slug,
       i.first_title
from public.playlists p
join public.profiles pr on pr.id = p.owner_id
left join (
  select pi.playlist_id,
         count(*)::int as n,
         (array_agg(s.video_url order by pi.position)
            filter (where s.video_url is not null))[1] as cover_video_url,
         (array_agg(s.slug  order by pi.position))[1]  as first_slug,
         (array_agg(s.title order by pi.position))[1]  as first_title
    from public.playlist_items pi
    join public.songs s on s.id = pi.song_id
   group by pi.playlist_id
) i on i.playlist_id = p.id;

grant select on public.playlists_listing to anon, authenticated;

-- --------------------------------------------------- découverte publique
-- Index partiel : seules les playlists publiques sont parcourues par date.
create index if not exists playlists_public_idx
  on public.playlists (updated_at desc)
  where is_public;
