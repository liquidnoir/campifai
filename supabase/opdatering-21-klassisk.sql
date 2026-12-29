-- ============================================
-- WE BUILT OTHER — opdatering 21
-- Klassisk side: udgivelser og numre får en markering "klassisk" (afledt af genren "Classical"),
-- værker med satser (komponist, værktitel, katalognummer, fremhævet værk), og playlister adskilles pr. side.
-- Kun additiv, undtagen to funktioner, der får en ekstra valgfri parameter. Kan køres, før den nye kode lægges online.
-- ============================================

-- 1) Klassisk-markering --------------------------------------------------------------------------
alter table public.releases
  add column if not exists is_classical boolean
  generated always as (lower(btrim(coalesce(genre, ''))) = 'classical') stored;
create index if not exists releases_is_classical_idx on public.releases (is_classical);

alter table public.tracks add column if not exists is_classical boolean not null default false;
update public.tracks t set is_classical = r.is_classical from public.releases r where r.id = t.release_id and t.is_classical is distinct from r.is_classical;
create index if not exists tracks_is_classical_idx on public.tracks (is_classical);

-- 2) Værker --------------------------------------------------------------------------------------
create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases(id) on delete cascade,
  publisher_id uuid not null references public.profiles(id) on delete cascade,
  composer text not null check (char_length(btrim(composer)) between 1 and 120),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  catalogue text check (catalogue is null or char_length(catalogue) <= 60),
  position integer not null default 0,
  featured boolean not null default false,
  created_at timestamp with time zone not null default now()
);
create index if not exists works_release_idx on public.works (release_id, position);
-- Højst ét fremhævet værk ad gangen
create unique index if not exists works_one_featured_idx on public.works ((true)) where featured;

alter table public.tracks add column if not exists work_id uuid references public.works(id) on delete set null;
create index if not exists tracks_work_idx on public.tracks (work_id);

alter table public.works enable row level security;

create policy "Alle kan se værker"
  on public.works for select
  to anon, authenticated
  using (true);

create policy "Publishers kan oprette værker på egne udgivelser"
  on public.works for insert
  to authenticated
  with check (exists (
    select 1 from public.releases r
    where r.id = release_id and (r.publisher_id = (select auth.uid()) or public.is_admin())
  ));

create policy "Publishers kan rette egne værker"
  on public.works for update
  to authenticated
  using (publisher_id = (select auth.uid()) or public.is_admin())
  with check (publisher_id = (select auth.uid()) or public.is_admin());

create policy "Publishers kan slette egne værker"
  on public.works for delete
  to authenticated
  using (publisher_id = (select auth.uid()) or public.is_admin());

-- Kun det nødvendige gives (ingen TRUNCATE m.m.), og "fremhævet" kan kun sættes via funktionen nedenfor
revoke all on public.works from anon, authenticated;
grant select on public.works to anon, authenticated;
grant insert (release_id, composer, title, catalogue, position) on public.works to authenticated;
grant update (composer, title, catalogue, position) on public.works to authenticated;
grant delete on public.works to authenticated;

-- Værkets publisher følger altid udgivelsens
create or replace function public.set_work_publisher()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select publisher_id into new.publisher_id from public.releases where id = new.release_id;
  if new.publisher_id is null then
    raise exception 'Udgivelsen findes ikke';
  end if;
  return new;
end $$;
revoke execute on function public.set_work_publisher() from public, anon, authenticated;
drop trigger if exists set_work_publisher on public.works;
create trigger set_work_publisher before insert on public.works
  for each row execute function public.set_work_publisher();

-- Et nummers markering "klassisk" følger udgivelsen, og et nummer kan kun høre under et værk på samme udgivelse
create or replace function public.sync_track_classical()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select r.is_classical into new.is_classical from public.releases r where r.id = new.release_id;
  new.is_classical := coalesce(new.is_classical, false);
  if new.work_id is not null
     and not exists (select 1 from public.works w where w.id = new.work_id and w.release_id = new.release_id) then
    raise exception 'Værket hører ikke til nummerets udgivelse';
  end if;
  return new;
end $$;
revoke execute on function public.sync_track_classical() from public, anon, authenticated;
drop trigger if exists sync_track_classical on public.tracks;
create trigger sync_track_classical before insert or update of release_id, work_id on public.tracks
  for each row execute function public.sync_track_classical();

-- Skifter en udgivelses genre til eller fra "Classical", følger alle dens numre med
create or replace function public.sync_release_tracks_classical()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_classical is distinct from old.is_classical then
    update public.tracks set is_classical = new.is_classical where release_id = new.id;
  end if;
  return null;
end $$;
revoke execute on function public.sync_release_tracks_classical() from public, anon, authenticated;
drop trigger if exists sync_release_tracks_classical on public.releases;
create trigger sync_release_tracks_classical after update of genre on public.releases
  for each row execute function public.sync_release_tracks_classical();

-- Kun administratorer fremhæver et værk (null fjerner fremhævelsen)
create or replace function public.set_featured_work(p_work_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Kun administratorer kan fremhæve et værk';
  end if;
  update public.works set featured = false where featured;
  if p_work_id is not null then
    update public.works set featured = true where id = p_work_id;
    if not found then
      raise exception 'Værket findes ikke';
    end if;
  end if;
end $$;
revoke execute on function public.set_featured_work(uuid) from public, anon;
grant execute on function public.set_featured_work(uuid) to authenticated;

-- 3) Playlister adskilles pr. side ----------------------------------------------------------------
alter table public.playlists add column if not exists site text not null default 'main' check (site in ('main', 'classical'));

-- 4) "Senest afspillet" og "Mine køb" vises pr. side ----------------------------------------------
drop function if exists public.my_recent_releases(integer);
create or replace function public.my_recent_releases(p_limit integer default 10, p_classical boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 30);
begin
  if v_user is null then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(row_to_json(q)::jsonb order by q."lastPlayedAt" desc)
    from (
      select
        r.id as "releaseId",
        r.title,
        r.type,
        r.cover_path as "coverPath",
        r.color,
        a.name as artist,
        x.last_played as "lastPlayedAt"
      from (
        select pe.release_id, max(pe.created_at) as last_played
        from public.play_events pe
        where pe.user_id = v_user and pe.release_id is not null
        group by pe.release_id
        order by max(pe.created_at) desc
        limit 100
      ) x
      join public.releases r on r.id = x.release_id and r.is_classical = p_classical
      left join public.artists a on a.id = r.artist_id
      order by x.last_played desc
      limit v_limit
    ) q
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.my_recent_releases(integer, boolean) from public, anon;
grant execute on function public.my_recent_releases(integer, boolean) to authenticated;

drop function if exists public.my_purchases();
create or replace function public.my_purchases(p_classical boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(row_to_json(q)::jsonb order by q."createdAt" desc)
    from (
      select
        pr.id as "purchaseId",
        pr.scope,
        pr.method,
        pr.created_at as "createdAt",
        pr.release_id as "releaseId",
        pr.collection_id as "collectionId",
        r.title as "releaseTitle",
        r.type as "releaseType",
        r.cover_path as "releaseCover",
        a.name as artist,
        c.title as "collectionTitle",
        c.season,
        c.year,
        c.enabled as "collectionEnabled",
        c.cover_path as "collectionCover",
        (select count(*) from public.collection_releases cr where cr.collection_id = pr.collection_id) as "releaseCount",
        coalesce(pay.amount_cents, case when pr.method = 'stripe' then 0 end) as "amountCents",
        coalesce(pay.currency, case when pr.method = 'stripe' then 'eur' end) as currency,
        pay.id as "paymentId"
      from public.purchases pr
      left join public.releases r on r.id = pr.release_id
      left join public.artists a on a.id = r.artist_id
      left join public.collections c on c.id = pr.collection_id
      left join lateral (
        select p.id, p.amount_cents, p.currency
        from public.payments p
        where p.user_id = pr.user_id
          and p.scope = pr.scope
          and p.release_id is not distinct from pr.release_id
          and p.collection_id is not distinct from pr.collection_id
        order by p.created_at desc
        limit 1
      ) pay on true
      where pr.user_id = v_user
        -- Køb af udgivelser vises på den side, udgivelsen hører til. Kollektioner hører til hovedsiden.
        and ((pr.release_id is not null and coalesce(r.is_classical, false) = p_classical)
             or (pr.release_id is null and not p_classical))
    ) q
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.my_purchases(boolean) from public, anon;
grant execute on function public.my_purchases(boolean) to authenticated;
