-- Opdatering 23: værkstyper (klaversonate, symfoni, klaverkoncert) og ét fremhævet værk pr. type.
-- Kør i Supabase → SQL Editor. Sikker at køre flere gange.

alter table public.works add column if not exists form text not null default 'other';
alter table public.works drop constraint if exists works_form_check;
alter table public.works add constraint works_form_check check (form in ('sonata', 'symphony', 'concerto', 'other'));

-- Eksisterende værker får en type ud fra titlen (kan rettes bagefter i administrationen)
update public.works set form = case
  when title ~* '(klaverkoncert|piano concerto|concerto|koncert)' then 'concerto'
  when title ~* '(symfoni|symphony)' then 'symphony'
  when title ~* '(sonate|sonata)' then 'sonata'
  else 'other' end
where form = 'other';

create index if not exists works_form_idx on public.works (form);

-- Højst ét fremhævet værk pr. type (før: ét i alt)
drop index if exists public.works_one_featured_idx;
create unique index if not exists works_one_featured_per_form_idx on public.works (form) where featured;

drop function if exists public.set_featured_work(uuid);
create or replace function public.set_featured_work(p_work_id uuid, p_featured boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_form text;
begin
  if not public.is_admin() then
    raise exception 'Kun administratorer kan fremhæve et værk';
  end if;
  if p_work_id is null then
    update public.works set featured = false where featured;
    return;
  end if;
  select form into v_form from public.works where id = p_work_id;
  if not found then
    raise exception 'Værket findes ikke';
  end if;
  if not p_featured then
    update public.works set featured = false where id = p_work_id;
    return;
  end if;
  update public.works set featured = false where featured and form = v_form and id <> p_work_id;
  update public.works set featured = true where id = p_work_id;
end $$;
revoke execute on function public.set_featured_work(uuid, boolean) from public, anon;
grant execute on function public.set_featured_work(uuid, boolean) to authenticated;

-- Når et fremhævet værk skifter type, må det ikke støde ind i et andet fremhævet værk af den nye type
create or replace function public.works_unfeature_on_form_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.featured and (tg_op = 'INSERT' or new.form is distinct from old.form) then
    new.featured := not exists (select 1 from public.works w where w.featured and w.form = new.form and w.id <> new.id);
  end if;
  return new;
end $$;
revoke all on function public.works_unfeature_on_form_change() from public, anon, authenticated;
drop trigger if exists works_unfeature_on_form_change on public.works;
create trigger works_unfeature_on_form_change before insert or update of form on public.works
  for each row execute function public.works_unfeature_on_form_change();
