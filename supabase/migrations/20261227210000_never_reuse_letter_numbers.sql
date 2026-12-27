-- A recommendation letter number is never used again, not even after its
-- letter is deleted.

-- The numbers of deleted letters, read from the audit log (administrators only):
-- this gives out the numbers and nothing else. A request without a user is the
-- server's own (anon cannot execute it).
create or replace function public.deleted_letter_numbers() returns setof text
    language sql stable security definer
    set search_path to ''
    as $$
  select a.old_value ->> 'letter_number'
  from public.audit_log a
  where a.entity = 'letter' and a.action = 'delete'
    and a.old_value ->> 'letter_number' is not null
    and (auth.uid() is null or public.is_active_user());
$$;

-- A letter number is never used again, not even after its letter is deleted.
-- Checked after the insert: a delete committed while the insert waited on the
-- unique index is then visible.
create or replace function public.check_letter_number_unused() returns trigger
    language plpgsql security definer
    set search_path to ''
    as $$
begin
  if exists (
    select 1 from public.audit_log a
    where a.entity = 'letter' and a.action = 'delete'
      and a.old_value ->> 'letter_number' = new.letter_number
  ) then
    -- the text of the unique constraint, which the app recognizes
    raise exception 'duplicate key value violates unique constraint "recommendation_letters_letter_number_key"'
      using errcode = '23505';
  end if;
  return new;
end;
$$;

-- One more than the highest sequence the year has used in the given format
create or replace function public.next_letter_number(
    p_format text,
    p_year integer
) returns text
    language plpgsql stable
    set search_path to ''
    as $$
declare
  filled constant text := replace(p_format, '[year]', p_year::text);
  pattern constant text := '^' || replace(
    regexp_replace(filled, '([.*+?^${}()|\[\]\\])', '\\\1', 'g'),
    '\[sequence\]', '([0-9]+)'
  ) || '$';
  serial numeric := 0;
  number text;
  restarted boolean := false;
  deleted text[];
begin
  if position('[sequence]' in filled) = 0 then
    return filled;
  end if;
  -- read once: the audit log holds every change in the CRM
  deleted := array(select public.deleted_letter_numbers());
  select coalesce(max(found.value), 0) into serial
  from (
    select (regexp_match(used.letter_number, pattern))[1]::numeric as value
    from (
      select l.letter_number from public.recommendation_letters l
      union all
      select unnest(deleted)
    ) used
  ) found
  -- a number typed far out of range does not move the sequence
  where found.value <= 999999999;
  loop
    serial := serial + 1;
    number := replace(filled, '[sequence]', lpad(serial::text, greatest(4, length(serial::text)), '0'));
    -- the table refuses such a number: a typed one has used up the top of the
    -- range, so the first free number is taken instead
    if not restarted and serial > 1 and (length(number) > 64 or number ~ '[0-9]{10}') then
      restarted := true;
      serial := 0;
      continue;
    end if;
    exit when not (number = any (deleted))
      and not exists (select 1 from public.recommendation_letters l where l.letter_number = number);
  end loop;
  return number;
end;
$$;

-- The number of a deleted letter is never used again, whoever inserts
create or replace trigger check_letter_number_trigger
    after insert on public.recommendation_letters
    for each row execute function public.check_letter_number_unused();

revoke all on function public.check_letter_number_unused() from public, anon, authenticated;
grant execute on function public.check_letter_number_unused() to service_role;
revoke all on function public.deleted_letter_numbers() from public, anon;
grant execute on function public.deleted_letter_numbers() to authenticated, service_role;
