-- =====================================================================
--  Correctif : les triggers de garde bloquaient le contexte serveur.
--
--  Dans le SQL Editor (ou avec la clé service_role), auth.uid() est NULL :
--  is_admin() renvoyait false et le garde-fou levait une exception, ce qui
--  rendait impossible la promotion du premier administrateur.
--
--  Sûr car RLS filtre déjà les visiteurs anonymes (eux aussi auth.uid() NULL) :
--    - profiles_update_own  : id = auth.uid() or is_admin()  -> faux pour anon
--    - songs_update/insert  : author_id = auth.uid() or is_admin() -> faux pour anon
--  Seuls postgres / service_role, qui contournent RLS, arrivent jusqu'ici.
-- =====================================================================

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
