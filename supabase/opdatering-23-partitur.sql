-- Opdatering 23: partitur (PDF) på en udgivelse.
-- Filen ligger i den private R2-spand og hentes kun sammen med musikken efter et køb. Sikker at køre flere gange.

alter table public.releases add column if not exists score_pdf_path text;

-- Partituret skal ligge i udgiverens egen mappe (<publisher-id>/<id>.pdf). Admins må bruge deres egen mappe.
create or replace function public.check_release_score_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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

revoke all on function public.check_release_score_path() from public, anon, authenticated;

drop trigger if exists releases_check_score_path on public.releases;
create trigger releases_check_score_path
  before insert or update of score_pdf_path on public.releases
  for each row execute function public.check_release_score_path();
