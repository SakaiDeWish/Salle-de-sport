-- Ciselé : le club (Supabase). À coller en une fois dans Supabase > SQL Editor > New query, puis Run.
-- Peut être relancé sans rien casser ni effacer. Demande que serveur/schema.sql ait déjà été lancé.
--
-- Les tables sont dans un schéma à part, « club », que l'API n'expose pas : on n'y touche que par les fonctions club_… ci-dessous.
-- C'est donc ici, et pas sur le téléphone, qu'on décide qui voit quoi. Aucune fonction ne renvoie un identifiant de compte ni une adresse e-mail.

create schema if not exists club;
revoke all on schema club from public;

-- ---------------------------------------------------------------- 1. Tables
create table if not exists club.profils (
  id        uuid primary key references auth.users (id) on delete cascade,
  pseudo    text not null,
  cle       text not null unique,                        -- pseudo sans accents ni majuscules
  visage    text,                                        -- null (la pierre), '0' à '7', ou 'photo'
  photo     text check (photo is null or octet_length(photo) <= 200000),
  photo_maj bigint not null default 0,
  rang      boolean not null default true,
  prive     boolean not null default false,
  voit      jsonb not null default '{"records":"amis","programme":"amis","salle":"amis"}',
  salle     text, salle_cle text, osm text,
  carats    int not null default 0, but text, jours int, semaines int not null default 0,
  semaine   int not null default 0, lundi date,          -- carats de la semaine, et quelle semaine
  mois      int not null default 0, moisde date,         -- séances du mois, et quel mois
  records   jsonb not null default '{}',
  prog      jsonb,                                       -- le programme suivi, seulement si la personne accepte de le montrer
  masque    boolean not null default false,              -- suspendu
  valide    boolean not null default false,              -- relu par l'équipe : les signalements ne le masquent plus tout seuls
  cree      timestamptz not null default now(),
  vu        timestamptz not null default now()
);
create index if not exists profils_carats on club.profils (carats);
create index if not exists profils_salle on club.profils (salle_cle);
create index if not exists profils_osm on club.profils (osm);

create table if not exists club.suivis (
  de uuid not null references club.profils (id) on delete cascade,
  a  uuid not null references club.profils (id) on delete cascade,
  accepte boolean not null default true,
  cree timestamptz not null default now(),
  primary key (de, a), check (de <> a)
);
create index if not exists suivis_a on club.suivis (a);

create table if not exists club.bloques (
  de uuid not null references club.profils (id) on delete cascade,
  a  uuid not null references club.profils (id) on delete cascade,
  primary key (de, a)
);
create index if not exists bloques_a on club.bloques (a);

create table if not exists club.programmes (
  id uuid primary key default gen_random_uuid(),
  auteur uuid not null references club.profils (id) on delete cascade,
  nom text not null, mot text, but text, jours int, niveau text, lieu text, duree int, img text,
  contenu jsonb not null check (octet_length(contenu::text) <= 60000),
  masque boolean not null default false, valide boolean not null default false,
  cree timestamptz not null default now()
);
create index if not exists programmes_auteur on club.programmes (auteur);

-- Favoris et avis portent sur un programme proposé (son uuid) ou sur un programme Ciselé livré avec l'app ('d1', 'd2'…).
create table if not exists club.favoris (
  qui uuid not null references club.profils (id) on delete cascade,
  prog text not null, cree timestamptz not null default now(),
  primary key (qui, prog)
);
create index if not exists favoris_prog on club.favoris (prog);

create table if not exists club.avis (
  id uuid primary key default gen_random_uuid(),
  qui uuid not null references club.profils (id) on delete cascade,
  prog text not null, note int not null check (note between 1 and 5), mot text,
  masque boolean not null default false, valide boolean not null default false,
  cree timestamptz not null default now(),
  unique (qui, prog)
);
create index if not exists avis_prog on club.avis (prog);

create table if not exists club.publications (
  id uuid primary key default gen_random_uuid(),
  auteur uuid not null references club.profils (id) on delete cascade,
  genre text not null check (genre in ('seance', 'photo', 'programme')),
  mot text, corps jsonb not null default '{}', prog uuid references club.programmes (id) on delete cascade,
  photo boolean not null default false,                  -- fichier <id>.jpg dans l'espace « club », montré aux amis seulement
  masque boolean not null default false, valide boolean not null default false,
  cree timestamptz not null default now()
);
create index if not exists publications_auteur on club.publications (auteur, cree desc);
create index if not exists publications_cree on club.publications (cree desc);

create table if not exists club.bravos (
  qui uuid not null references club.profils (id) on delete cascade,
  pub uuid not null references club.publications (id) on delete cascade,
  cree timestamptz not null default now(),
  primary key (qui, pub)
);
create index if not exists bravos_pub on club.bravos (pub);

create table if not exists club.signalements (
  id bigint generated always as identity primary key,
  qui uuid not null references club.profils (id) on delete cascade,
  genre text not null check (genre in ('profil', 'programme', 'publication', 'avis')),
  cible uuid not null, motif text not null, traite boolean not null default false,
  cree timestamptz not null default now(),
  unique (qui, genre, cible)
);
create index if not exists signalements_cible on club.signalements (genre, cible);

create table if not exists club.actes (qui uuid not null references auth.users (id) on delete cascade, quoi text not null, quand timestamptz not null default now());
create index if not exists actes_qui on club.actes (qui, quoi, quand);

create table if not exists club.equipe (id uuid primary key references auth.users (id) on delete cascade);   -- qui relit les signalements
create table if not exists club.mots (mot text primary key);                                                  -- mots refusés, sans accents : la liste s'allonge depuis Supabase

insert into club.mots (mot) values ('connard'), ('connasse'), ('salope'), ('encule'), ('enculer'), ('pute'), ('putes'), ('fdp'), ('ntm'), ('batard'), ('pd'), ('tapette'), ('gouine'), ('negre'), ('bougnoule'), ('youpin'), ('nazi'), ('hitler'),
  ('suicide toi'), ('tue toi'), ('porno'), ('porn'), ('nudes'), ('onlyfans'), ('bite'), ('chatte'), ('trenbolone'), ('dianabol'), ('anavar'), ('winstrol'), ('clenbuterol'), ('sarms'), ('testosterone injectable') on conflict do nothing;

-- Deuxième serrure : même si le schéma était exposé un jour, aucune ligne ne sortirait.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'club' loop execute format('alter table club.%I enable row level security', t); end loop;
end $$;
revoke all on all tables in schema club from public, anon, authenticated;

-- ---------------------------------------------------------------- 2. Petites fonctions internes
create or replace function club.plat(t text) returns text language sql immutable set search_path = '' as $$
  select lower(btrim(regexp_replace(normalize(coalesce(t, ''), NFD), U&'[\0300-\036F]', '', 'g')))
$$;
create or replace function club.mots_de(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(club.plat(t), '[^a-z0-9]+', ' ', 'g'))
$$;
create or replace function club.jour() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Paris')::date $$;
create or replace function club.lundi() returns date language sql stable set search_path = '' as $$ select date_trunc('week', club.jour())::date $$;
create or replace function club.moisci() returns date language sql stable set search_path = '' as $$ select date_trunc('month', club.jour())::date $$;
create or replace function club.entier(v jsonb, bas int, haut int) returns int language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' then least(haut, greatest(bas, round((v #>> '{}')::numeric)))::int end
$$;

-- Texte écrit par quelqu'un : court, sans lien, sans adresse ni numéro, sans mot refusé.
create or replace function club.texte(t text, n int) returns text language plpgsql stable set search_path = '' as $$
declare s text := left(btrim(regexp_replace(translate(coalesce(t, ''), '<>"`', '    '), '[[:cntrl:]]', ' ', 'g')), n);
begin
  if s = '' then return null; end if;
  if s ~* '(https?:|www\.|[a-z0-9-]+\.(com|fr|net|org|io|me|gg|ru|xyz|shop|app|link)([^a-z]|$)|[^ ]+@[^ ]+\.[a-z])' or s ~ '(^|[^0-9])(\+33 ?|0)[1-9]([ .-]?\d{2}){4}([^0-9]|$)' then raise exception 'lien' using errcode = 'P0001'; end if;
  if exists (select 1 from club.mots m where ' ' || club.mots_de(s) || ' ' like '% ' || m.mot || ' %') then raise exception 'mot' using errcode = 'P0001'; end if;
  return s;
end $$;

-- La personne qui appelle. Sans profil ou suspendue, elle ne peut rien publier.
create or replace function club.moi(ecrire boolean default true) returns uuid language plpgsql stable set search_path = '' as $$
declare p club.profils;
begin
  if auth.uid() is null then raise exception 'connexion' using errcode = 'P0001'; end if;
  select * into p from club.profils x where x.id = auth.uid();
  if p.id is null then raise exception 'profil' using errcode = 'P0001'; end if;
  if ecrire and p.masque then raise exception 'suspendu' using errcode = 'P0001'; end if;
  return p.id;
end $$;
create or replace function club.equipier() returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from club.equipe e where e.id = auth.uid()) $$;

-- Pas plus de n fois par jour.
create or replace function club.frein(q text, n int) returns void language plpgsql set search_path = '' as $$
begin
  delete from club.actes a where a.qui = auth.uid() and a.quand < now() - interval '1 day';
  if (select count(*) from club.actes a where a.qui = auth.uid() and a.quoi = q) >= n then raise exception 'trop' using errcode = 'P0001'; end if;
  insert into club.actes (qui, quoi) values (auth.uid(), q);
end $$;

create or replace function club.suit(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from club.suivis s where s.de = x and s.a = y and s.accepte) $$;
create or replace function club.ami(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select club.suit(x, y) and club.suit(y, x) $$;
create or replace function club.bloque(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from club.bloques b where (b.de = x and b.a = y) or (b.de = y and b.a = x)) $$;
create or replace function club.signale(x uuid, g text, c uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from club.signalements s where s.qui = x and s.genre = g and s.cible = c) $$;
-- x peut-il savoir que y existe ? Puis : x peut-il voir ce que y publie ?
create or replace function club.existe(x uuid, y club.profils) returns boolean language sql stable set search_path = '' as $$ select x = y.id or (not y.masque and not club.bloque(x, y.id) and not club.signale(x, 'profil', y.id)) $$;
create or replace function club.ouvert(x uuid, y club.profils) returns boolean language sql stable set search_path = '' as $$ select x = y.id or (club.existe(x, y) and (not y.prive or club.suit(x, y.id))) $$;
create or replace function club.montre(x uuid, y club.profils, k text) returns boolean language sql stable set search_path = '' as $$
  select x = y.id or (club.ouvert(x, y) and case coalesce(y.voit ->> k, 'amis') when 'tous' then true when 'amis' then club.ami(x, y.id) else false end)
$$;

-- Une personne en petit : pour les visages et les noms.
create or replace function club.mini(x uuid, p club.profils) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('nom', p.pseudo, 'carats', p.carats, 'visage', case when p.visage = 'photo' then case when x = p.id or club.ami(x, p.id) then to_jsonb('photo'::text) else 'null'::jsonb end when p.visage is null then 'null'::jsonb else to_jsonb(p.visage::int) end,
    'photo', case when p.visage = 'photo' and (x = p.id or club.ami(x, p.id)) then p.photo_maj end)
$$;
-- Une personne telle que x a le droit de la voir.
create or replace function club.vue(x uuid, p club.profils) returns jsonb language plpgsql stable set search_path = '' as $$
declare o jsonb := club.mini(x, p); ouvre boolean := club.ouvert(x, p);
begin
  o := o || jsonb_build_object('prive', p.prive, 'ferme', not ouvre, 'teSuit', club.suit(p.id, x), 'suivi', (select case when s.accepte then 'oui' else 'demande' end from club.suivis s where s.de = x and s.a = p.id));
  if not ouvre then return o; end if;
  return o || jsonb_build_object('but', p.but, 'jours', p.jours, 'semaines', p.semaines, 'rang', p.rang,
    'semaine', case when p.lundi = club.lundi() then p.semaine else 0 end, 'mois', case when p.moisde = club.moisci() then p.mois else 0 end,
    'abonnes', (select count(*) from club.suivis s where s.a = p.id and s.accepte), 'suit', (select count(*) from club.suivis s where s.de = p.id and s.accepte),
    'salle', case when club.montre(x, p, 'salle') then p.salle end, 'osm', case when club.montre(x, p, 'salle') then p.osm end,
    'records', case when club.montre(x, p, 'records') then p.records end,
    'prog', case when p.prog is not null and club.montre(x, p, 'programme') then jsonb_build_object('nom', p.prog ->> 'n', 'jours', jsonb_array_length(coalesce(p.prog -> 'd', '[]'))) end);
end $$;

-- Un programme, un avis, une publication, vus par x.
create or replace function club.comptes(i text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('favoris', count(*), 'mois', count(*) filter (where f.cree > now() - interval '30 days')) || (select jsonb_build_object('n', count(*), 'moy', coalesce(round(avg(a.note), 2), 0)) from club.avis a where a.prog = i and not a.masque)
  from club.favoris f where f.prog = i
$$;
create or replace function club.vue_prog(x uuid, g club.programmes, p club.profils) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'nom', g.nom, 'mot', g.mot, 'but', g.but, 'jours', g.jours, 'niveau', g.niveau, 'lieu', g.lieu, 'duree', g.duree, 'img', g.img, 'cree', g.cree, 'moi', g.auteur = x, 'auteur', club.mini(x, p)) || club.comptes(g.id::text)
$$;
create or replace function club.vue_pub(x uuid, u club.publications, p club.profils) returns jsonb language plpgsql stable set search_path = '' as $$
declare c jsonb := u.corps;
begin
  -- Les charges suivent le réglage « Mes records ».
  if c ? 'exos' and not club.montre(x, p, 'records') then c := jsonb_set(c, '{exos}', (select coalesce(jsonb_agg(e || '{"p":0}'), '[]') from jsonb_array_elements(c -> 'exos') e)); end if;
  return c || jsonb_build_object('id', u.id, 'type', u.genre, 'mot', u.mot, 'prog', u.prog, 'cree', u.cree, 'moi', u.auteur = x, 'photo', u.photo and (u.auteur = x or club.ami(x, u.auteur)), 'auteur', club.mini(x, p),
    'nbravos', (select count(*) from club.bravos b join club.profils q on q.id = b.qui where b.pub = u.id and not q.masque),
    'bravos', (select coalesce(jsonb_agg(club.mini(x, q)), '[]') from (select q.* from club.bravos b join club.profils q on q.id = b.qui where b.pub = u.id and q.id <> x and not q.prive and club.existe(x, q) order by club.suit(x, q.id) desc, b.cree limit 3) q));
end $$;

-- Un programme retiré emporte ses favoris et ses avis (ils ne peuvent pas être reliés à la table : certains portent sur les programmes de l'app).
create or replace function club.prog_parti() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from club.favoris f where f.prog = old.id::text; delete from club.avis a where a.prog = old.id::text; return null; end $$;
drop trigger if exists prog_parti on club.programmes;
create trigger prog_parti after delete on club.programmes for each row execute function club.prog_parti();

-- ---------------------------------------------------------------- 3. Ce que l'app appelle
-- Le club est-il là ? Seule fonction ouverte sans connexion ; elle ne dit rien d'autre.
create or replace function public.club_ouvert() returns boolean language sql stable set search_path = '' as $$ select true $$;

-- Tout ce qu'il faut pour dessiner l'onglet, en une fois.
create or replace function public.club_tout() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x uuid := auth.uid(); m club.profils; r jsonb;
begin
  if x is null then raise exception 'connexion' using errcode = 'P0001'; end if;
  select * into m from club.profils p where p.id = x;
  with
  gens as (
    select id from (
      (select s.a as id, 0 as o, s.cree as d from club.suivis s where s.de = x order by s.cree desc limit 120)
      union all (select s.de, 0, s.cree from club.suivis s where s.a = x and s.accepte order by s.cree desc limit 120)
      union all (select p.id, 1, p.vu from club.profils p where m.id is not null and p.id <> x and (p.osm = m.osm or p.salle_cle = m.salle_cle) and club.montre(x, p, 'salle') order by p.vu desc limit 30)
      union all (select p.id, 2, p.vu from club.profils p where p.id <> x and not p.prive and p.vu > now() - interval '60 days' order by (p.but is not distinct from m.but) desc, (p.jours is not distinct from m.jours) desc, p.vu desc limit 24)
    ) t group by id order by min(o) limit 260),
  groupe as (select p.id from club.profils p where p.id <> x and p.rang and not p.prive and not p.masque and p.vu > now() - interval '21 days' order by abs(p.carats - coalesce(m.carats, 0)), p.id limit 29),
  vus as (select p.id, club.vue(x, p) || jsonb_build_object('groupe', p.id in (select id from groupe)) as v, p.vu from club.profils p where p.id <> x and (p.id in (select id from gens) or p.id in (select id from groupe)) and club.existe(x, p)),
  pubs as (select u.id from ((select u.id, u.cree from club.publications u join club.suivis s on s.a = u.auteur and s.de = x and s.accepte where not u.masque and u.cree > now() - interval '90 days' order by u.cree desc limit 40)
      union (select u.id, u.cree from club.publications u where not u.masque and u.cree > now() - interval '90 days' order by u.cree desc limit 60)) u)
  select jsonb_build_object(
    'moi', case when m.id is not null then club.vue(x, m) || jsonb_build_object('voit', m.voit, 'image', m.photo, 'suspendu', m.masque) end,
    'equipe', case when club.equipier() then (select count(*) from (select distinct genre, cible from club.signalements where not traite) s) else 0 end,
    'gens', (select coalesce(jsonb_agg(v order by vu desc), '[]') from vus),
    'demandes', (select coalesce(jsonb_agg(club.mini(x, p) order by s.cree desc), '[]') from club.suivis s join club.profils p on p.id = s.de where s.a = x and not s.accepte and club.existe(x, p)),
    'bloques', (select coalesce(jsonb_agg(p.pseudo), '[]') from club.bloques b join club.profils p on p.id = b.a where b.de = x),
    'programmes', (select coalesce(jsonb_agg(club.vue_prog(x, g, p)), '[]') from (select g.*, (select count(*) from club.favoris f where f.prog = g.id::text) as nf from club.programmes g where not g.masque or g.auteur = x) g0
        join club.programmes g on g.id = g0.id join club.profils p on p.id = g.auteur
        where club.ouvert(x, p) and not club.signale(x, 'programme', g.id) and (g.auteur = x or g.id in (select id from club.programmes order by cree desc limit 40) or g0.nf >= (select coalesce(min(n), 0) from (select count(*) n from club.favoris group by prog order by 1 desc limit 80) z))),
    'comptes', (select coalesce(jsonb_object_agg(i, club.comptes(i)), '{}') from (select distinct prog as i from club.favoris where prog ~ '^d\d+$' union select distinct prog from club.avis where prog ~ '^d\d+$') t),
    'favoris', (select coalesce(jsonb_agg(f.prog order by f.cree), '[]') from club.favoris f where f.qui = x),
    'avis', (select coalesce(jsonb_agg(jsonb_build_object('id', a.prog, 'n', a.note, 't', a.mot)), '[]') from club.avis a where a.qui = x),
    'bravos', (select coalesce(jsonb_agg(b.pub), '[]') from club.bravos b where b.qui = x),
    'fil', (select coalesce(jsonb_agg(club.vue_pub(x, u, p) order by u.cree desc), '[]') from club.publications u join club.profils p on p.id = u.auteur
        where u.id in (select id from pubs) and club.ouvert(x, p) and not club.signale(x, 'publication', u.id) and (u.genre <> 'programme' or exists (select 1 from club.programmes g where g.id = u.prog and not g.masque))),
    'defi', jsonb_build_object('groupe', (select coalesce(sum(p.mois), 0) from club.profils p where p.moisde = club.moisci() and not p.masque),
        'avec', (select coalesce(jsonb_agg(club.mini(x, p)), '[]') from (select p.* from club.profils p where p.id <> x and p.rang and not p.prive and p.moisde = club.moisci() and p.mois > 0 and club.existe(x, p) order by club.suit(x, p.id) desc, p.vu desc limit 5) p))
  ) into r;
  return r;
end $$;

-- Créer ou modifier son profil. Un champ absent ne change pas.
create or replace function public.club_profil(o jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := auth.uid(); a club.profils; n text := regexp_replace(btrim(coalesce(o ->> 'pseudo', '')), '\s+', ' ', 'g'); v text; ph text;
begin
  if x is null then raise exception 'connexion' using errcode = 'P0001'; end if;
  select * into a from club.profils p where p.id = x for update;
  if a.id is null and coalesce(o ->> 'regles', '') <> 'true' then raise exception 'regles' using errcode = 'P0001'; end if;
  if a.masque then raise exception 'suspendu' using errcode = 'P0001'; end if;
  perform club.frein('profil', 40);
  if a.id is null or (n <> '' and n <> a.pseudo) then
    if n !~ '^[[:alnum:] ._-]{2,20}$' or club.mots_de(n) = '' or club.mots_de(n) ~ '(^| )(cisele|admin|moderateur|moderation|support|equipe cisele)( |$)' then raise exception 'pseudo' using errcode = 'P0001'; end if;
    perform club.texte(n, 20);
    if exists (select 1 from club.profils p where p.cle = club.plat(n) and p.id <> x) then raise exception 'pris' using errcode = 'P0001'; end if;
  else n := a.pseudo; end if;
  v := case when not o ? 'visage' then a.visage when o ->> 'visage' ~ '^([0-7]|photo)$' then o ->> 'visage' end;
  ph := case when not o ? 'image' then a.photo when o ->> 'image' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then o ->> 'image' end;
  if v = 'photo' and ph is null then v := null; end if;
  insert into club.profils as p (id, pseudo, cle, visage, photo, photo_maj, rang, prive, voit, salle, salle_cle, osm)
  values (x, n, club.plat(n), v, ph, case when ph is null then 0 else (extract(epoch from clock_timestamp()) * 1000)::bigint end, coalesce((o ->> 'rang')::boolean, a.rang, true), coalesce((o ->> 'prive')::boolean, a.prive, false),
    (select jsonb_object_agg(k, case when o -> 'voit' ->> k in ('amis', 'tous', 'personne') then o -> 'voit' ->> k else coalesce(a.voit ->> k, 'amis') end) from unnest(array['records', 'programme', 'salle']) k),
    case when o ? 'salle' then club.texte(o ->> 'salle', 150) else a.salle end, case when o ? 'salle' then nullif(club.mots_de(o ->> 'salle'), '') else a.salle_cle end, case when o ? 'salle' then left(nullif(o ->> 'osm', ''), 40) else a.osm end)
  on conflict (id) do update set pseudo = excluded.pseudo, cle = excluded.cle, visage = excluded.visage, photo = excluded.photo, photo_maj = case when p.photo is distinct from excluded.photo then excluded.photo_maj else p.photo_maj end,
    rang = excluded.rang, prive = excluded.prive, voit = excluded.voit, salle = excluded.salle, salle_cle = excluded.salle_cle, osm = excluded.osm, vu = now();
  -- Ce qu'on ne montre plus à personne ne reste pas sur le serveur.
  update club.profils p set records = case when p.voit ->> 'records' = 'personne' then '{}' else p.records end, prog = case when p.voit ->> 'programme' = 'personne' then null else p.prog end,
    salle = case when p.voit ->> 'salle' = 'personne' then null else p.salle end, salle_cle = case when p.voit ->> 'salle' = 'personne' then null else p.salle_cle end, osm = case when p.voit ->> 'salle' = 'personne' then null else p.osm end where p.id = x;
  -- Un profil redevenu public accepte ceux qui attendaient.
  if not coalesce((o ->> 'prive')::boolean, a.prive, false) then update club.suivis s set accepte = true where s.a = x and not s.accepte; end if;
exception when unique_violation then raise exception 'pris' using errcode = 'P0001';
end $$;

-- Où l'on en est : envoyé par l'app après une séance. Les nombres viennent du téléphone, donc bornés, jamais garantis.
create or replace function public.club_progres(o jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); p club.profils; r jsonb;
begin
  perform club.frein('progres', 200);
  select * into p from club.profils q where q.id = x;
  select coalesce(jsonb_object_agg(k, jsonb_build_object('p', least(1000, greatest(0, round((v ->> 'p')::numeric, 2))), 'r', least(500, greatest(1, (v ->> 'r')::numeric::int)))), '{}') into r
    from (select * from jsonb_each(case when jsonb_typeof(o -> 'records') = 'object' then o -> 'records' else '{}' end) limit 60) t (k, v) where k ~ '^[a-z0-9-]{2,60}$' and jsonb_typeof(v -> 'p') = 'number' and jsonb_typeof(v -> 'r') = 'number';
  update club.profils q set vu = now(), carats = coalesce(club.entier(o -> 'carats', 0, 9999), 0), semaines = coalesce(club.entier(o -> 'semaines', 0, 999), 0),
    but = case when o ->> 'but' in ('masse', 'force', 'forme') then o ->> 'but' end, jours = club.entier(o -> 'jours', 1, 7),
    semaine = coalesce(club.entier(o -> 'semaine', 0, 60), 0), lundi = club.lundi(), mois = coalesce(club.entier(o -> 'mois', 0, 62), 0), moisde = club.moisci(),
    records = case when p.voit ->> 'records' = 'personne' then '{}' else r end,
    prog = case when p.voit ->> 'programme' = 'personne' or jsonb_typeof(o -> 'prog') is distinct from 'object' or octet_length((o -> 'prog')::text) > 60000 then null else o -> 'prog' end
  where q.id = x;
end $$;

create or replace function club.nomme(n text) returns club.profils language plpgsql stable set search_path = '' as $$
declare p club.profils;
begin
  select * into p from club.profils q where q.cle = club.plat(n);
  if p.id is null or not club.existe(auth.uid(), p) then raise exception 'absent' using errcode = 'P0001'; end if;
  return p;
end $$;

-- Suivre. Si le profil est privé, c'est une demande.
create or replace function public.club_suivre(nom text, oui boolean) returns text language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); p club.profils := club.nomme(nom);
begin
  if p.id = x then return null; end if;
  if not oui then delete from club.suivis s where s.de = x and s.a = p.id; return null; end if;
  perform club.frein('suivre', 200);
  insert into club.suivis (de, a, accepte) values (x, p.id, not p.prive) on conflict do nothing;
  return (select case when s.accepte then 'oui' else 'demande' end from club.suivis s where s.de = x and s.a = p.id);
end $$;
create or replace function public.club_repondre(nom text, oui boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); p club.profils := club.nomme(nom);
begin
  if oui then update club.suivis s set accepte = true where s.de = p.id and s.a = x; else delete from club.suivis s where s.de = p.id and s.a = x; end if;
end $$;
create or replace function public.club_bloquer(nom text, oui boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(false); y uuid := (select q.id from club.profils q where q.cle = club.plat(nom));
begin
  if y is null or y = x then return; end if;
  if not oui then delete from club.bloques b where b.de = x and b.a = y; return; end if;
  insert into club.bloques (de, a) values (x, y) on conflict do nothing;
  delete from club.suivis s where (s.de = x and s.a = y) or (s.de = y and s.a = x);
  delete from club.bravos b using club.publications u where u.id = b.pub and ((b.qui = x and u.auteur = y) or (b.qui = y and u.auteur = x));
end $$;

-- Un programme qu'on a le droit d'ouvrir : livré avec l'app, ou proposé par quelqu'un de visible.
create or replace function club.prog_ok(x uuid, i text) returns boolean language plpgsql stable set search_path = '' as $$
begin
  if i ~ '^d\d{1,3}$' then return true; end if;
  if i !~ '^[0-9a-f-]{36}$' then return false; end if;
  return exists (select 1 from club.programmes g join club.profils p on p.id = g.auteur where g.id = i::uuid and (not g.masque or g.auteur = x) and club.ouvert(x, p));
end $$;
create or replace function public.club_favori(id text, oui boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi();
begin
  if not oui then delete from club.favoris f where f.qui = x and f.prog = club_favori.id; return; end if;
  if not club.prog_ok(x, id) then raise exception 'absent' using errcode = 'P0001'; end if;
  perform club.frein('favori', 200);
  insert into club.favoris (qui, prog) values (x, id) on conflict do nothing;
end $$;
-- Une note de 0 retire l'avis. On ne note pas son propre programme.
create or replace function public.club_avis(id text, note int, mot text default null) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); t text;
begin
  if coalesce(note, 0) = 0 then delete from club.avis a where a.qui = x and a.prog = club_avis.id; return; end if;
  if not club.prog_ok(x, id) or note not between 1 and 5 then raise exception 'absent' using errcode = 'P0001'; end if;
  if exists (select 1 from club.programmes g where g.id::text = club_avis.id and g.auteur = x) then raise exception 'soi' using errcode = 'P0001'; end if;
  perform club.frein('avis', 30); t := club.texte(mot, 300);
  insert into club.avis as a (qui, prog, note, mot) values (x, id, note, t)
  on conflict (qui, prog) do update set note = excluded.note, valide = a.valide and a.mot is not distinct from excluded.mot, mot = excluded.mot, cree = now();
end $$;
create or replace function public.club_bravo(id uuid, oui boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi();
begin
  if not oui then delete from club.bravos b where b.qui = x and b.pub = club_bravo.id; return; end if;
  if not exists (select 1 from club.publications u join club.profils p on p.id = u.auteur where u.id = club_bravo.id and not u.masque and u.auteur <> x and club.ouvert(x, p)) then raise exception 'absent' using errcode = 'P0001'; end if;
  perform club.frein('bravo', 400);
  insert into club.bravos (qui, pub) values (x, id) on conflict do nothing;
end $$;

-- Proposer un programme : tous les textes qu'il contient passent par le filtre.
create or replace function public.club_proposer(o jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); i uuid; c jsonb := o -> 'contenu'; t text;
begin
  perform club.frein('proposer', 5);
  if (select count(*) from club.programmes g where g.auteur = x) >= 20 then raise exception 'trop' using errcode = 'P0001'; end if;
  if jsonb_typeof(c) is distinct from 'object' or jsonb_typeof(c -> 'd') is distinct from 'array' or jsonb_array_length(c -> 'd') not between 1 and 14 or octet_length(c::text) > 60000 then raise exception 'contenu' using errcode = 'P0001'; end if;
  for t in select v #>> '{}' from jsonb_path_query(c, 'strict $.**') v where jsonb_typeof(v) = 'string' loop perform club.texte(t, 400); end loop;
  insert into club.programmes (auteur, nom, mot, but, jours, niveau, lieu, duree, img, contenu)
  values (x, coalesce(club.texte(c ->> 'n', 60), 'Programme'), club.texte(o ->> 'mot', 140), case when o ->> 'but' in ('masse', 'force', 'forme') then o ->> 'but' end, jsonb_array_length(c -> 'd'),
    case when o ->> 'niveau' in ('debutant', 'intermediaire', 'avance') then o ->> 'niveau' end, case when o ->> 'lieu' in ('salle', 'halteres', 'corps', 'rue') then o ->> 'lieu' end, club.entier(o -> 'duree', 10, 240),
    case when o ->> 'img' ~ '^[a-z0-9-]{2,20}$' then o ->> 'img' else 'barre' end, c) returning id into i;
  insert into club.publications (auteur, genre, prog) values (x, 'programme', i);
  return i;
end $$;

-- Publier une séance ou une photo. L'app envoie ensuite l'image sous le nom renvoyé ici.
create or replace function public.club_publier(o jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(); i uuid; c jsonb := '{}'; g text := case when o ->> 'type' = 'seance' then 'seance' else 'photo' end;
begin
  perform club.frein('publier', 10);
  if g = 'photo' and coalesce(o ->> 'photo', '') <> 'true' then raise exception 'contenu' using errcode = 'P0001'; end if;
  if g = 'seance' then c := jsonb_build_object('titre', coalesce(club.texte(o ->> 'titre', 60), 'Séance'), 'carats', coalesce(club.entier(o -> 'carats', 0, 12), 0),
      'chiffres', (select coalesce(jsonb_agg(jsonb_build_array(z ->> 0, left(regexp_replace(z ->> 1, '[^0-9 a-zA-Z,.]', '', 'g'), 12))), '[]') from (select z from jsonb_array_elements(case when jsonb_typeof(o -> 'chiffres') = 'array' then o -> 'chiffres' else '[]' end) z where z ->> 0 in ('Temps', 'Volume', 'Séries', 'Tours') limit 4) t),
      'exos', (select coalesce(jsonb_agg(jsonb_build_object('id', z ->> 'id', 'n', coalesce(club.entier(z -> 'n', 1, 30), 1), 'r', coalesce(club.entier(z -> 'r', 1, 500), 1), 'p', case when jsonb_typeof(z -> 'p') = 'number' then least(1000, greatest(0, round((z ->> 'p')::numeric, 2))) else 0 end, 's', coalesce(z ->> 's', '') = 'true')), '[]')
        from (select z from jsonb_array_elements(case when jsonb_typeof(o -> 'exos') = 'array' then o -> 'exos' else '[]' end) z where z ->> 'id' ~ '^[a-z0-9-]{2,60}$' limit 20) t)); end if;
  insert into club.publications (auteur, genre, mot, corps, photo) values (x, g, club.texte(o ->> 'mot', 140), c, coalesce(o ->> 'photo', '') = 'true') returning id into i;
  return i;
end $$;
create or replace function public.club_retirer(id uuid) returns void language sql security definer set search_path = '' as $$
  delete from club.publications u where u.id = club_retirer.id and u.auteur = auth.uid();
  delete from club.programmes g where g.id = club_retirer.id and g.auteur = auth.uid();
$$;
-- Les images à effacer avant de supprimer son profil ou son compte.
create or replace function public.club_mes_photos() returns setof text language sql stable security definer set search_path = '' as $$ select u.id || '.jpg' from club.publications u where u.auteur = auth.uid() and u.photo $$;
create or replace function public.club_quitter() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from club.profils p where p.id = auth.uid() and p.masque) then raise exception 'suspendu' using errcode = 'P0001'; end if;   -- sinon, on reviendrait aussitôt sous un autre nom
  delete from club.profils p where p.id = auth.uid();
end $$;

-- Le détail d'un programme : son contenu et ses avis. '@pseudo' : le programme que cette personne suit.
create or replace function public.club_programme(id text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x uuid := auth.uid(); p club.profils;
begin
  if x is null then raise exception 'connexion' using errcode = 'P0001'; end if;
  if left(id, 1) = '@' then p := club.nomme(substr(id, 2)); if p.prog is null or not club.montre(x, p, 'programme') then raise exception 'absent' using errcode = 'P0001'; end if; return jsonb_build_object('contenu', p.prog, 'avis', '[]'::jsonb); end if;
  if not club.prog_ok(x, id) then raise exception 'absent' using errcode = 'P0001'; end if;
  return jsonb_build_object('contenu', (select g.contenu from club.programmes g where g.id::text = club_programme.id),
    'avis', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'auteur', club.mini(x, q), 'n', a.note, 't', a.mot, 'cree', a.cree) order by (a.mot is null), a.cree desc), '[]')
      from (select * from club.avis a where a.prog = club_programme.id and a.qui <> x and not a.masque and not club.signale(x, 'avis', a.id) order by (a.mot is null), a.cree desc limit 60) a join club.profils q on q.id = a.qui where club.existe(x, q)));
end $$;

create or replace function public.club_membre(nom text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x uuid := auth.uid(); p club.profils := club.nomme(nom);
begin
  if not club.ouvert(x, p) then return club.vue(x, p) || '{"seances":[],"programmes":[]}'; end if;
  return club.vue(x, p) || jsonb_build_object(
    'seances', (select coalesce(jsonb_agg(club.vue_pub(x, u, p) order by u.cree desc), '[]') from (select * from club.publications u where u.auteur = p.id and u.genre = 'seance' and not u.masque and not club.signale(x, 'publication', u.id) order by u.cree desc limit 8) t join club.publications u on u.id = t.id),
    'programmes', (select coalesce(jsonb_agg(club.vue_prog(x, g, p) order by g.cree desc), '[]') from club.programmes g where g.auteur = p.id and not g.masque and not club.signale(x, 'programme', g.id)));
end $$;
-- Par pseudo, ou par salle si la personne la montre. Les pseudos qui commencent ainsi d'abord.
create or replace function public.club_chercher(texte text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x uuid := auth.uid(); q text := replace(replace(replace(left(club.plat(texte), 40), '\', ''), '%', ''), '_', '\_');
begin
  if x is null then raise exception 'connexion' using errcode = 'P0001'; end if;
  if length(q) < 2 then return '[]'; end if;
  return (select coalesce(jsonb_agg(club.vue(x, p) || jsonb_build_object('raison', case when not t.n then p.salle end) order by t.n desc, t.d desc, p.cle), '[]')
    from (select p.id, p.cle like '%' || q || '%' as n, p.cle like q || '%' as d from club.profils p where p.id <> x and (p.cle like '%' || q || '%' or (length(q) > 2 and club.plat(p.salle) like '%' || q || '%' and club.montre(x, p, 'salle'))) order by 2 desc, 3 desc, p.vu desc limit 30) t
    join club.profils p on p.id = t.id where club.existe(x, p));
end $$;
create or replace function public.club_libre(pseudo text) returns boolean language sql stable security definer set search_path = '' as $$ select auth.uid() is not null and not exists (select 1 from club.profils p where p.cle = club.plat(club_libre.pseudo) and p.id <> auth.uid()) $$;
-- Les photos de profil, réservées aux amis.
create or replace function public.club_visages(noms text[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(p.pseudo, p.photo), '{}') from (select * from club.profils p where p.cle = any (select club.plat(n) from unnest(noms[1:40]) n)) p where p.visage = 'photo' and p.photo is not null and club.ami(auth.uid(), p.id) and club.existe(auth.uid(), p)
$$;

-- Signaler. Au troisième signalement de personnes différentes, le contenu disparaît en attendant une décision.
create or replace function public.club_signaler(cible text, motif text) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid := club.moi(false); g text; c uuid;
begin
  perform club.frein('signaler', 40);
  if left(cible, 1) = '@' then select 'profil', p.id into g, c from club.profils p where p.cle = club.plat(substr(cible, 2));
  elsif cible ~ '^[0-9a-f-]{36}$' then
    select t.g, t.i into g, c from (select 'publication' g, u.id i, u.auteur a from club.publications u where u.id = cible::uuid union all select 'programme', p.id, p.auteur from club.programmes p where p.id = cible::uuid union all select 'avis', v.id, v.qui from club.avis v where v.id = cible::uuid) t where t.a <> x; end if;
  if c is null or c = x then raise exception 'absent' using errcode = 'P0001'; end if;
  insert into club.signalements (qui, genre, cible, motif) values (x, g, c, left(coalesce(motif, 'Autre chose'), 80)) on conflict do nothing;
  if (select count(*) from club.signalements s where s.genre = g and s.cible = c and not s.traite) >= 3 then
    if g = 'publication' then update club.publications set masque = true where id = c and not valide;
    elsif g = 'programme' then update club.programmes set masque = true where id = c and not valide;
    elsif g = 'avis' then update club.avis set masque = true where id = c and not valide;
    else update club.profils set masque = true where id = c and not valide; end if;
  end if;
end $$;

-- Pour l'équipe seulement : ce qu'il reste à relire, puis la décision.
create or replace function public.club_a_lire() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not club.equipier() then raise exception 'absent' using errcode = 'P0001'; end if;
  return (select coalesce(jsonb_agg(z order by z ->> 'depuis'), '[]') from (
    select jsonb_build_object('genre', s.genre, 'id', s.cible, 'n', count(*), 'motifs', jsonb_agg(distinct s.motif), 'depuis', min(s.cree),
      'nom', max(coalesce(p.pseudo, pu.pseudo, pg.pseudo, pa.pseudo)), 'texte', max(coalesce(u.mot, g.nom || coalesce(' : ' || g.mot, ''), a.mot, p.pseudo)),
      'photo', bool_or(coalesce(u.photo, false)), 'image', case when s.genre = 'profil' then max(p.photo) end, 'masque', bool_or(coalesce(u.masque, g.masque, a.masque, p.masque))) as z
    from club.signalements s
    left join club.publications u on s.genre = 'publication' and u.id = s.cible left join club.profils pu on pu.id = u.auteur
    left join club.programmes g on s.genre = 'programme' and g.id = s.cible left join club.profils pg on pg.id = g.auteur
    left join club.avis a on s.genre = 'avis' and a.id = s.cible left join club.profils pa on pa.id = a.qui
    left join club.profils p on s.genre = 'profil' and p.id = s.cible
    where not s.traite and coalesce(u.id, g.id, a.id, p.id) is not null group by s.genre, s.cible limit 60) t);
end $$;
create or replace function public.club_trancher(genre text, id uuid, garder boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not club.equipier() then raise exception 'absent' using errcode = 'P0001'; end if;
  if genre = 'publication' then if garder then update club.publications u set masque = false, valide = true where u.id = club_trancher.id; else delete from club.publications u where u.id = club_trancher.id; end if;
  elsif genre = 'programme' then if garder then update club.programmes u set masque = false, valide = true where u.id = club_trancher.id; else delete from club.programmes u where u.id = club_trancher.id; end if;
  elsif genre = 'avis' then if garder then update club.avis u set masque = false, valide = true where u.id = club_trancher.id; else delete from club.avis u where u.id = club_trancher.id; end if;
  elsif genre = 'profil' then update club.profils u set masque = not garder, valide = garder where u.id = club_trancher.id; end if;
  update club.signalements s set traite = true where s.genre = club_trancher.genre and s.cible = club_trancher.id;
end $$;

-- ---------------------------------------------------------------- 4. Les photos publiées
-- Espace privé : une image s'appelle <id de la publication>.jpg. Vue par son auteur, ses amis, et l'équipe si elle est signalée.
create or replace function public.club_photo_mienne(nom text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from club.publications u where u.id::text || '.jpg' = nom and u.photo and u.auteur = auth.uid())
$$;
create or replace function public.club_photo_visible(nom text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from club.publications u join club.profils p on p.id = u.auteur where u.id::text || '.jpg' = nom and u.photo
    and (u.auteur = auth.uid() or (not u.masque and club.ouvert(auth.uid(), p) and club.ami(auth.uid(), u.auteur)) or (club.equipier() and exists (select 1 from club.signalements s where s.genre = 'publication' and s.cible = u.id))))
$$;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('club', 'club', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "club : voir" on storage.objects;
drop policy if exists "club : ajouter" on storage.objects;
drop policy if exists "club : retirer" on storage.objects;
create policy "club : voir"    on storage.objects for select to authenticated using (bucket_id = 'club' and public.club_photo_visible(name));
create policy "club : ajouter" on storage.objects for insert to authenticated with check (bucket_id = 'club' and public.club_photo_mienne(name));
create policy "club : retirer" on storage.objects for delete to authenticated using (bucket_id = 'club' and public.club_photo_mienne(name));

-- ---------------------------------------------------------------- 5. Qui peut appeler quoi
-- Les fonctions internes ne sont ouvertes à personne ; celles de l'app, aux personnes connectées.
revoke all on all functions in schema club from public, anon, authenticated;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'club\_%' loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public.club_ouvert() to anon;
notify pgrst, 'reload schema';

-- Pour relire les signalements depuis l'app, ajoute ton compte à l'équipe (une seule fois, avec l'adresse de ton compte Ciselé) :
--   insert into club.equipe select id from auth.users where email = 'TON ADRESSE' on conflict do nothing;
