-- =====================================================================
--  Accords & Paroles — schéma initial
--  À exécuter dans Supabase : SQL Editor, ou `supabase db push`.
-- =====================================================================

create extension if not exists pgcrypto;

create type public.song_status as enum ('draft', 'pending', 'published', 'rejected');
create type public.user_role as enum ('user', 'admin');

-- ---------------------------------------------------------------- profils

create table public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  username     text unique not null,
  display_name text not null default '',
  role         public.user_role not null default 'user',
  bio          text,
  created_at   timestamptz not null default now()
);

comment on table public.profiles is 'Profil public lié à auth.users. Le rôle n''est modifiable que par un admin.';

-- ---------------------------------------------------------------- chansons

create table public.songs (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references public.profiles(id) on delete cascade,
  slug         text not null unique,
  title        text not null check (char_length(title) between 1 and 200),
  artist       text not null default '' check (char_length(artist) <= 200),
  album        text check (char_length(album) <= 200),
  year         int check (year between 1000 and 2200),
  song_key     text check (char_length(song_key) <= 12),
  capo         int not null default 0 check (capo between 0 and 11),
  content      text not null default '' check (char_length(content) <= 60000),
  video_url    text check (char_length(video_url) <= 500),
  status       public.song_status not null default 'draft',
  review_note  text,
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  published_at timestamptz,
  rights_ack   boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  search       tsvector generated always as (
                 to_tsvector('french', coalesce(title, '') || ' ' || coalesce(artist, '') || ' ' || coalesce(album, ''))
               ) stored
);

create index songs_search_idx     on public.songs using gin (search);
create index songs_published_idx  on public.songs (status, published_at desc);
create index songs_author_idx     on public.songs (author_id, updated_at desc);

-- ---------------------------------------------------------------- favoris

create table public.favorites (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  song_id    uuid not null references public.songs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create index favorites_song_idx on public.favorites (song_id);

-- ---------------------------------------------------------------- playlists

create table public.playlists (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 1000),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index playlists_owner_idx on public.playlists (owner_id, updated_at desc);

create table public.playlist_items (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  song_id     uuid not null references public.songs(id) on delete cascade,
  position    int not null default 0,
  added_at    timestamptz not null default now(),
  primary key (playlist_id, song_id)
);

create index playlist_items_order_idx on public.playlist_items (playlist_id, position);

-- =====================================================================
--  Fonctions utilitaires
-- =====================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- unaccent n'est pas toujours activable : repli sur une translitération simple
create or replace function public.unaccent_fallback(value text)
returns text
language sql
immutable
as $$
  select translate(
    value,
    'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ',
    'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'
  );
$$;

create or replace function public.slugify(value text)
returns text
language sql
immutable
as $$
  select trim(both '-' from
    regexp_replace(
      regexp_replace(lower(public.unaccent_fallback(value)), '[^a-z0-9]+', '-', 'g'),
      '-{2,}', '-', 'g'
    )
  );
$$;

/** Génère un slug unique à partir du titre (+ artiste) à l'insertion. */
create or replace function public.songs_set_slug()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  if new.slug is not null and new.slug <> '' then
    return new;
  end if;
  base := public.slugify(coalesce(new.artist, '') || '-' || new.title);
  base := nullif(base, '');
  base := coalesce(base, 'chanson');
  candidate := base;
  while exists (select 1 from public.songs s where s.slug = candidate) loop
    n := n + 1;
    candidate := base || '-' || n::text;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

create trigger songs_slug_trg
  before insert on public.songs
  for each row execute function public.songs_set_slug();

/** Horodatage de mise à jour. */
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger songs_touch_trg     before update on public.songs     for each row execute function public.touch_updated_at();
create trigger playlists_touch_trg before update on public.playlists for each row execute function public.touch_updated_at();

/**
 * Garde-fou de modération : un non-admin ne peut ni publier, ni rejeter,
 * ni toucher aux champs de revue, ni modifier une chanson déjà publiée.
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

  -- non-admin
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

  if old.status = 'published' then
    raise exception 'Chanson publiée : demandez une dépublication à un administrateur';
  end if;

  new.review_note  := old.review_note;
  new.reviewed_by  := old.reviewed_by;
  new.reviewed_at  := old.reviewed_at;
  new.published_at := old.published_at;
  new.author_id    := old.author_id;
  return new;
end;
$$;

create trigger songs_guard_trg
  before insert or update on public.songs
  for each row execute function public.songs_guard_status();

/** Un utilisateur ne peut pas s'auto-promouvoir admin. */
create or replace function public.profiles_guard_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.is_admin()
     and new.role is distinct from old.role then
    raise exception 'Modification du rôle réservée aux administrateurs';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role_trg
  before update on public.profiles
  for each row execute function public.profiles_guard_role();

/** Création automatique du profil à l'inscription. */
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := public.slugify(coalesce(new.raw_user_meta_data->>'user_name',
                                  split_part(coalesce(new.email, 'membre'), '@', 1)));
  base := coalesce(nullif(base, ''), 'membre');
  candidate := base;
  while exists (select 1 from public.profiles p where p.username = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', candidate)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
--  RLS
-- =====================================================================

alter table public.profiles       enable row level security;
alter table public.songs          enable row level security;
alter table public.favorites      enable row level security;
alter table public.playlists      enable row level security;
alter table public.playlist_items enable row level security;

-- profils : lisibles par tous, modifiables par leur propriétaire (rôle protégé par trigger)
create policy profiles_select on public.profiles
  for select using (true);
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- chansons : publiées visibles de tous ; brouillons visibles de l'auteur et des admins
create policy songs_select on public.songs
  for select using (
    status = 'published'
    or author_id = auth.uid()
    or public.is_admin()
  );
create policy songs_insert on public.songs
  for insert with check (author_id = auth.uid());
create policy songs_update on public.songs
  for update using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid() or public.is_admin());
create policy songs_delete on public.songs
  for delete using (author_id = auth.uid() or public.is_admin());

-- favoris : strictement privés
create policy favorites_all on public.favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- playlists : publiques en lecture si is_public, sinon propriétaire
create policy playlists_select on public.playlists
  for select using (is_public or owner_id = auth.uid() or public.is_admin());
create policy playlists_insert on public.playlists
  for insert with check (owner_id = auth.uid());
create policy playlists_update on public.playlists
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy playlists_delete on public.playlists
  for delete using (owner_id = auth.uid() or public.is_admin());

create policy playlist_items_select on public.playlist_items
  for select using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and (p.is_public or p.owner_id = auth.uid() or public.is_admin())
    )
  );
create policy playlist_items_write on public.playlist_items
  for all using (
    exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid())
  );

-- =====================================================================
--  Compteurs publics (favoris) sans exposer qui a mis en favori
-- =====================================================================

create or replace function public.song_favorite_count(p_song_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*) from public.favorites f where f.song_id = p_song_id;
$$;

grant execute on function public.song_favorite_count(uuid) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- =====================================================================
--  Promouvoir le premier administrateur (à lancer une fois, après signup) :
--    update public.profiles set role = 'admin' where id =
--      (select id from auth.users where email = 'vous@example.com');
-- =====================================================================
