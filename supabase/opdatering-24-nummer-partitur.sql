-- Opdatering 24: eget partitur på et nummer (fx en anden version).
-- Lagt på databasen 01-01-2027.
alter table public.tracks add column if not exists score_pdf_path text;

create or replace function public.check_track_score_path() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.score_pdf_path is not null then
    if not (new.score_pdf_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$') then
      raise exception 'Ugyldig sti til partituret';
    end if;
    if left(new.score_pdf_path, 36) <> new.publisher_id::text and not public.is_admin() then
      raise exception 'Partituret skal ligge i udgiverens egen mappe';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.check_track_score_path() from public, anon, authenticated;
drop trigger if exists tracks_check_score_path on public.tracks;
create trigger tracks_check_score_path before insert or update of score_pdf_path, release_id on public.tracks
  for each row execute function public.check_track_score_path();
