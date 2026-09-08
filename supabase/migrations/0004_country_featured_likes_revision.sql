-- =====================================================================
--  0004 — pays, mises en avant, « j'aime », révision d'une chanson publiée
-- =====================================================================

-- ------------------------------------------------------------- pays

/**
 * Liste de référence, modifiable par un administrateur depuis /admin/pays :
 * ce n'est pas une liste de pays au sens strict, on y mélange volontairement
 * des pays et des régions (Asie, Europe, Amériques).
 */
create table if not exists public.countries (
  code       text primary key check (code ~ '^[a-z][a-z0-9_-]{1,31}$'),
  label_fr   text not null check (char_length(label_fr) between 1 and 60),
  label_en   text not null check (char_length(label_en) between 1 and 60),
  position   int  not null default 100,
  created_at timestamptz not null default now()
);

comment on table public.countries is
  'Provenance d''une chanson. Éditable par un admin, sans redéploiement.';

insert into public.countries (code, label_fr, label_en, position) values
  ('thailande', 'Thaïlande',   'Thailand', 10),
  ('laos',      'Laos',        'Laos',     20),
  ('asie',      'Asie',        'Asia',     30),
  ('france',    'France',      'France',   40),
  ('europe',    'Europe',      'Europe',   50),
  ('usa',       'États-Unis',  'USA',      60),
  ('amerique',  'Amériques',   'Americas', 70),
  ('autre',     'Autre',       'Other',    999)
on conflict (code) do nothing;

alter table public.songs
  add column if not exists country text
    references public.countries(code) on update cascade on delete set null;

create index if not exists songs_country_idx on public.songs (country);

/**
 * Reprise : le catalogue existant est rattaché à « Asie ».
 *
 * `where country is null` rend l'instruction rejouable — relancer la migration
 * ne réécrasera pas une provenance choisie depuis. Les triggers de garde
 * laissent passer : dans le SQL Editor `auth.uid()` est NULL, donc
 * `songs_guard_status` prend sa branche administrateur.
 */
update public.songs set country = 'asie' where country is null;

-- ------------------------------------------------- mise en avant (max 5)

alter table public.songs
  add column if not exists featured_at timestamptz;

create index if not exists songs_featured_idx
  on public.songs (featured_at desc nulls last);

/**
 * Cinq mises en avant au plus, et seulement par un administrateur. Le plafond
 * vit ici et non dans l'interface : deux admins qui cliquent en même temps ne
 * doivent pas pouvoir en créer six.
 */
create or replace function public.songs_guard_featured()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  previous timestamptz := case when tg_op = 'UPDATE' then old.featured_at else null end;
  taken int;
begin
  if new.featured_at is not distinct from previous then
    return new;
  end if;

  -- auth.uid() NULL = administration directe de la base (SQL Editor)
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Mise en avant réservée aux administrateurs';
  end if;

  if new.featured_at is not null then
    select count(*) into taken
      from public.songs s
     where s.featured_at is not null
       and s.id is distinct from new.id;
    if taken >= 5 then
      raise exception 'Cinq chansons sont déjà mises en avant : retirez-en une d''abord';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists songs_guard_featured_trg on public.songs;
create trigger songs_guard_featured_trg
  before insert or update on public.songs
  for each row execute function public.songs_guard_featured();

-- ---------------------------------------------------------- j'aime

/**
 * Un « j'aime » par membre et par chanson : la clé primaire le garantit,
 * aucune vérification applicative n'est nécessaire.
 */
create table if not exists public.song_likes (
  song_id    uuid not null references public.songs(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (song_id, user_id)
);

create index if not exists song_likes_user_idx on public.song_likes (user_id);

alter table public.song_likes enable row level security;

-- le décompte est public : sans lecture ouverte, la vue ne pourrait pas compter
drop policy if exists song_likes_select on public.song_likes;
create policy song_likes_select on public.song_likes
  for select using (true);

drop policy if exists song_likes_insert on public.song_likes;
create policy song_likes_insert on public.song_likes
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists song_likes_delete on public.song_likes;
create policy song_likes_delete on public.song_likes
  for delete using (user_id = auth.uid());

-- --------------------------------------------------------- pays : RLS

alter table public.countries enable row level security;

drop policy if exists countries_select on public.countries;
create policy countries_select on public.countries
  for select using (true);

drop policy if exists countries_write on public.countries;
create policy countries_write on public.countries
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------- révision d'une chanson publiée

/**
 * Remplace le garde-fou de 0002. Seul changement : l'auteur d'une chanson
 * publiée peut de nouveau la modifier. Il ne peut toujours pas la laisser
 * publiée — le contrôle `status in ('draft','pending')` plus haut l'oblige à
 * repasser par la file d'attente — et `published_at` est conservé, ce qui
 * distingue une révision d'une première soumission.
 */
create or replace function public.songs_guard_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- admin connecté, ou administration directe de la base (auth.uid() NULL)
  if auth.uid() is null or public.is_admin() then
    if new.status = 'published' and (old is null or old.status is distinct from 'published') then
      new.published_at := coalesce(new.published_at, now());
      new.reviewed_by  := auth.uid();
      new.reviewed_at  := now();
    elsif new.status = 'rejected' and (old is null or old.status is distinct from 'rejected') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
    return new;
  end if;

  -- membre connecté
  if new.status not in ('draft', 'pending') then
    raise exception 'Seul un administrateur peut publier ou rejeter une chanson';
  end if;

  if tg_op = 'INSERT' then
    new.review_note  := null;
    new.reviewed_by  := null;
    new.reviewed_at  := null;
    new.published_at := null;
    return new;
  end if;

  new.review_note  := old.review_note;
  new.reviewed_by  := old.reviewed_by;
  new.reviewed_at  := old.reviewed_at;
  new.published_at := old.published_at;
  new.author_id    := old.author_id;
  return new;
end;
$$;

-- ------------------------------------------------------ vue de listage

/**
 * Vue de listage : elle porte le nom de l'auteur, les libellés de pays et le
 * nombre de « j'aime », pour que le tri se fasse en base plutôt qu'après coup.
 *
 * `security_invoker = true` est essentiel : sans lui la vue lirait les tables
 * avec les droits de son propriétaire et court-circuiterait RLS.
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
  coalesce(v.n, 0)  as likes_count
from public.songs s
join public.profiles p on p.id = s.author_id
left join public.countries c on c.code = s.country
left join (
  select song_id, count(*)::int as n
    from public.song_likes
   group by song_id
) v on v.song_id = s.id;

grant select on public.songs_listing to anon, authenticated;
