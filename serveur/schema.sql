-- Carat : comptes et sauvegarde en ligne (Supabase).
-- À coller en une fois dans Supabase > SQL Editor > New query, puis Run. Peut être relancé sans rien casser.

-- 1. Les données : une ligne par sorte de donnée (séances, programmes, réglages…), pour chaque personne.
create table if not exists public.donnees (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cle     text not null check (cle ~ '^gymcoach\.[A-Za-z0-9]{1,40}$'),
  valeur  text check (valeur is null or octet_length(valeur) <= 8000000),   -- null : retirée sur un appareil
  maj     timestamptz not null default clock_timestamp(),
  primary key (user_id, cle)
);

-- L'heure vient toujours du serveur : un téléphone mal réglé ne peut pas écraser les autres.
create or replace function public.donnees_maj() returns trigger language plpgsql set search_path = '' as $$
begin
  new.maj := clock_timestamp();
  return new;
end $$;
drop trigger if exists donnees_maj on public.donnees;
create trigger donnees_maj before insert or update on public.donnees for each row execute function public.donnees_maj();

-- Au plus 120 lignes par personne : l'app en utilise environ 60.
create or replace function public.donnees_limite() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.donnees d where d.user_id = new.user_id) >= 120
     and not exists (select 1 from public.donnees d where d.user_id = new.user_id and d.cle = new.cle) then
    raise exception 'trop de données';
  end if;
  return new;
end $$;
drop trigger if exists donnees_limite on public.donnees;
create trigger donnees_limite before insert on public.donnees for each row execute function public.donnees_limite();

-- Chacun ne voit et ne modifie que ses lignes.
alter table public.donnees enable row level security;
drop policy if exists "lire les siennes" on public.donnees;
drop policy if exists "ajouter les siennes" on public.donnees;
drop policy if exists "modifier les siennes" on public.donnees;
drop policy if exists "retirer les siennes" on public.donnees;
create policy "lire les siennes"     on public.donnees for select to authenticated using ((select auth.uid()) = user_id);
create policy "ajouter les siennes"  on public.donnees for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier les siennes" on public.donnees for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "retirer les siennes"  on public.donnees for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.donnees from anon;
grant select, insert, update, delete on public.donnees to authenticated;

-- 2. Les photos de progression : un espace privé, un dossier par personne.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 6291456, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "photos : lire les siennes" on storage.objects;
drop policy if exists "photos : ajouter les siennes" on storage.objects;
drop policy if exists "photos : remplacer les siennes" on storage.objects;
drop policy if exists "photos : retirer les siennes" on storage.objects;
create policy "photos : lire les siennes"      on storage.objects for select to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : ajouter les siennes"   on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : remplacer les siennes" on storage.objects for update to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos : retirer les siennes"   on storage.objects for delete to authenticated using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 3. Supprimer son compte depuis l'app (demandé par l'App Store et par le RGPD). Les lignes partent avec le compte ; l'app retire les photos juste avant.
create or replace function public.supprimer_mon_compte() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
