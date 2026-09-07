-- =====================================================================
--  0003 — pseudo & photo de profil, image de chanson, chansons privées
-- =====================================================================

-- ------------------------------------------------- profils : pseudo + avatar

alter table public.profiles
  add column if not exists avatar_url text check (char_length(avatar_url) <= 500);

-- pseudo : 3-24 caractères, minuscules, chiffres, tiret, underscore
alter table public.profiles
  drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
  check (username ~ '^[a-z0-9][a-z0-9_-]{2,23}$');

-- ------------------------------------------- chansons : image + visibilité

do $$
begin
  if not exists (select 1 from pg_type where typname = 'song_visibility') then
    create type public.song_visibility as enum ('public', 'private');
  end if;
end
$$;

alter table public.songs
  add column if not exists cover_url text check (char_length(cover_url) <= 500),
  add column if not exists visibility public.song_visibility not null default 'public';

create index if not exists songs_visibility_idx
  on public.songs (visibility, status, published_at desc);

/**
 * Une chanson privée ne passe pas par la modération : elle reste en 'draft'
 * et n'est lisible que par son auteur et les administrateurs.
 */
create or replace function public.songs_guard_visibility()
returns trigger
language plpgsql
as $$
begin
  if new.visibility = 'private' and new.status in ('pending', 'published') then
    new.status := 'draft';
  end if;
  return new;
end;
$$;

drop trigger if exists songs_guard_visibility_trg on public.songs;
create trigger songs_guard_visibility_trg
  before insert or update on public.songs
  for each row execute function public.songs_guard_visibility();

-- lecture : publiée ET publique, sinon auteur ou admin
drop policy if exists songs_select on public.songs;
create policy songs_select on public.songs
  for select using (
    (status = 'published' and visibility = 'public')
    or author_id = auth.uid()
    or public.is_admin()
  );

-- =====================================================================
--  Storage : avatars et pochettes
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152,
   array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('covers', 'covers', true, 4194304,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- lecture publique des deux buckets
drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id in ('avatars', 'covers'));

-- écriture : chacun dans son dossier <auth.uid()>/…
drop policy if exists "media own insert" on storage.objects;
create policy "media own insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media own update" on storage.objects;
create policy "media own update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('avatars', 'covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media own delete" on storage.objects;
create policy "media own delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
