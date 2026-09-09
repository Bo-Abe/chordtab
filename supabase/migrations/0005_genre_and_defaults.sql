-- =====================================================================
--  0005 — genre musical, valeurs par défaut à la création
-- =====================================================================

-- ------------------------------------------------------------ genres

/**
 * Genre musical. Même principe que `countries` : la liste vit en base et se
 * modifie depuis /admin/genres, sans redéploiement.
 *
 * Un seul libellé, pas de traduction : « Pop/Rock », « Lamvong » ou
 * « Chachacha » s'écrivent pareil dans les deux langues.
 */
create table if not exists public.genres (
  code       text primary key check (code ~ '^[a-z][a-z0-9_-]{1,31}$'),
  label      text not null check (char_length(label) between 1 and 60),
  position   int  not null default 100,
  created_at timestamptz not null default now()
);

comment on table public.genres is
  'Genre musical d''une chanson. Éditable par un admin, sans redéploiement.';

insert into public.genres (code, label, position) values
  ('pop-rock',   'Pop/Rock',   10),
  ('lamvong',    'Lamvong',    20),
  ('chachacha',  'Chachacha',  30),
  ('dance',      'Dance',      40),
  ('slow',       'Slow',       50),
  ('lam',        'Lam',        60),
  ('other',      'Other',     999)
on conflict (code) do nothing;

alter table public.genres enable row level security;

drop policy if exists genres_select on public.genres;
create policy genres_select on public.genres
  for select using (true);

drop policy if exists genres_write on public.genres;
create policy genres_write on public.genres
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------- songs.genre

alter table public.songs
  add column if not exists genre text
    references public.genres(code) on update cascade on delete set null;

create index if not exists songs_genre_idx on public.songs (genre);

/**
 * Reprise : tout le catalogue existant passe en « Other ».
 * `where genre is null` rend l'instruction rejouable.
 */
update public.songs set genre = 'other' where genre is null;

-- --------------------------------------------- valeurs par défaut

/**
 * Défauts posés en base et pas seulement dans le formulaire : l'import YouTube
 * en lot insère sans passer par l'éditeur, et sans ces défauts ses chansons
 * arriveraient sans genre ni provenance.
 *
 * Ils ne touchent que les lignes futures — le catalogue existant garde ce que
 * `0004` (provenance « Asie ») et la reprise ci-dessus lui ont donné.
 */
alter table public.songs alter column genre   set default 'other';
alter table public.songs alter column country set default 'thailande';

-- ------------------------------------------------- vue de listage

/**
 * Recrée la vue de `0004` en y ajoutant le libellé de genre.
 *
 * `security_invoker = true` reste indispensable : sans lui la vue lirait les
 * tables avec les droits de son propriétaire et court-circuiterait RLS.
 */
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
