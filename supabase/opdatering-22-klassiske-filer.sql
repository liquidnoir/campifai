-- Opdatering 22: klassiske numre med fulde filer i en privat R2-spand.
-- Kør i Supabase → SQL Editor. Sikker at køre flere gange.
--
-- audio_path peger fortsat på det offentlige 90 sekunders preview (den almindelige afspiller spiller kun det).
-- De fulde filer ligger i den private spand under disse nøgler og kan kun hentes med et signeret link efter et køb.
-- Længden på hele nummeret gemmes i den eksisterende kolonne duration_sec.

alter table public.tracks add column if not exists full_mp3_path text;
alter table public.tracks add column if not exists full_wav_path text;

-- En fuld fil skal ligge i udgivelsens publishers egen mappe (<publisher-id>/<id>.mp3|wav), så ingen kan pege sit nummer
-- på en andens private fil og dermed få den udleveret. Admins må bruge deres egen mappe.
create or replace function public.check_track_full_paths()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.full_mp3_path is not null then
    if not (new.full_mp3_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.mp3$') then
      raise exception 'Ugyldig MP3-sti';
    end if;
    if left(new.full_mp3_path, 36) <> new.publisher_id::text and not public.is_admin() then
      raise exception 'MP3-filen skal ligge i udgiverens egen mappe';
    end if;
  end if;
  if new.full_wav_path is not null then
    if not (new.full_wav_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.wav$') then
      raise exception 'Ugyldig WAV-sti';
    end if;
    if left(new.full_wav_path, 36) <> new.publisher_id::text and not public.is_admin() then
      raise exception 'WAV-filen skal ligge i udgiverens egen mappe';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.check_track_full_paths() from public, anon, authenticated;

drop trigger if exists tracks_check_full_paths on public.tracks;
create trigger tracks_check_full_paths
  before insert or update of full_mp3_path, full_wav_path, release_id on public.tracks
  for each row execute function public.check_track_full_paths();
