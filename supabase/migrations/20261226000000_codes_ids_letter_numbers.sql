-- Candidate codes, record ids and letter numbers (#158)

CREATE OR REPLACE FUNCTION "public"."candidate_check_char"("prefix" "text", "serial" bigint) RETURNS "text"
    LANGUAGE "plpgsql" IMMUTABLE
    SET "search_path" TO ''
    AS $$
declare
  -- six digits at least; a longer serial is kept whole, never cut
  digits constant text := lpad(serial::text, greatest(6, length(serial::text)), '0');
  letters constant text := 'ABCDEFGHJKLMNPRSTUVWXYZ';
  total integer := 0;
  digit integer;
begin
  if prefix = 'UA' then
    -- Luhn: double every second digit from the right of the payload
    for i in 1..length(digits) loop
      digit := substr(digits, length(digits) + 1 - i, 1)::integer;
      if i % 2 = 1 then
        digit := digit * 2;
        if digit > 9 then
          digit := digit - 9;
        end if;
      end if;
      total := total + digit;
    end loop;
    return ((10 - total % 10) % 10)::text;
  end if;
  -- FN: positional weights 1..n modulo 23, mapped onto a 23-letter alphabet
  for i in 1..length(digits) loop
    total := total + substr(digits, i, 1)::integer * i;
  end loop;
  return substr(letters, total % 23 + 1, 1);
end;
$$;

CREATE OR REPLACE FUNCTION "public"."issue_candidate_code"("citizenship" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  is_ukrainian constant boolean :=
    citizenship is null or upper(trim(citizenship)) in ('', 'UA', 'UKR', 'UKRAINE', 'UKRAINIAN');
  prefix constant text := case when is_ukrainian then 'UA' else 'FN' end;
  serial bigint;
  code text;
begin
  loop
    if is_ukrainian then
      serial := nextval('public.candidate_ua_seq');
    else
      serial := nextval('public.candidate_fn_seq');
    end if;
    code := prefix || '-' || lpad(serial::text, greatest(6, length(serial::text)), '0')
      || '-' || public.candidate_check_char(prefix, serial);
    -- an ID taken by hand (seed, import of old records) or merged away is skipped
    exit when not exists (select 1 from public.contacts c where c.candidate_code = code)
      and not exists (select 1 from public.candidate_id_aliases a where a.alias_code = code);
  end loop;
  return code;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_candidate_code"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if tg_op = 'UPDATE' and old.candidate_code is not null then
    -- The ID is permanent: it never changes, even when citizenship does
    new.candidate_code := old.candidate_code;
    return new;
  end if;
  -- only the server's own writes (seed) may bring an ID with them
  if current_setting('role') in ('anon', 'authenticated') then
    new.candidate_code := null;
  end if;
  if new.contact_type = 'candidate' and new.candidate_code is null then
    new.candidate_code := public.issue_candidate_code(new.citizenship);
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."assign_record_id"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if current_setting('role') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.id := nextval(pg_get_serial_sequence(format('%I.%I', tg_table_schema, tg_table_name), 'id'));
    elsif new.id is distinct from old.id then
      raise exception 'A record id cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger "00_assign_record_id"
    before insert or update on public.application_stage_changes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.applications
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.companies
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.contact_notes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.contacts
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.favicons_excluded_domains
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.interviews
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.jobs
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.pipeline_stages
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.pipelines
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.recommendation_letters
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.tags
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.tasks
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.unit_contact_points
    for each row execute function public.assign_record_id();

revoke all on function
    public.assign_record_id(),
    public.candidate_check_char(text, bigint),
    public.issue_candidate_code(text)
from public, anon, authenticated;
grant execute on function
    public.assign_record_id(),
    public.candidate_check_char(text, bigint),
    public.issue_candidate_code(text)
to service_role;
revoke all on all sequences in schema public from anon, authenticated;

-- not valid: rows already there are kept as they are
alter table public.recommendation_letters
    add constraint recommendation_letters_letter_number_check
    check (length(letter_number) <= 64 and letter_number !~ '[0-9]{10}') not valid;
