-- The stage error names the Declined stage, a letter number format without
-- [sequence] stops offering a used number, and days_open is never negative.
-- create or replace keeps the existing grants.

create or replace function public.close_vacancy(
    p_vacancy_id bigint,
    p_status text default 'filled',
    p_closure_reason text default null,
    p_decline_rest boolean default true,
    p_rejection_reason text default 'position-filled'
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  vacancy public.vacancies;
  rejected public.pipeline_stages;
  application public.applications;
  rejected_count integer := 0;
begin
  if p_status not in ('filled', 'cancelled') then
    raise exception 'A vacancy is closed as filled or cancelled';
  end if;
  select * into vacancy from public.vacancies where id = p_vacancy_id;
  if not found then
    raise exception 'Vacancy not found' using errcode = 'P0002';
  end if;
  if vacancy.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;
  -- row level security hides another recruiter's vacancy from the lock
  select * into vacancy from public.vacancies where id = p_vacancy_id for update;
  if not found then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  if vacancy.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;

  if p_decline_rest then
    select * into rejected from public.pipeline_stages s
      where s.pipeline_id = vacancy.pipeline_id and s.kind = 'declined'
      order by s.position limit 1;
    for application in
      select a.* from public.applications a
        join public.pipeline_stages s on s.id = a.stage_id
      where a.vacancy_id = vacancy.id and s.kind not in ('recommended', 'declined')
      order by a.id
    loop
      if not public.can_work_vacancy(vacancy.id) then
        raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
      end if;
      if rejected.id is null then
        raise exception 'This pipeline has no Declined stage';
      end if;
      update public.applications set
        stage_id = rejected.id,
        stage_entered_at = now(),
        index = 0,
        rejection_reason = p_rejection_reason,
        rejected_at = now()
      where id = application.id;
      insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, staff_id)
      values (application.id, application.stage_id, rejected.id, rejected.name, public.current_staff_id());
      rejected_count := rejected_count + 1;
    end loop;
  end if;

  update public.vacancies set
    status = p_status,
    -- opened_at is the user's local date, which can be ahead of UTC
    closed_at = coalesce(closed_at, greatest(current_date, opened_at)),
    closure_reason = coalesce(p_closure_reason, closure_reason)
  where id = vacancy.id
  returning * into vacancy;
  return jsonb_build_object('vacancy', to_jsonb(vacancy), 'rejectedCount', rejected_count);
end;
$$;

create or replace function public.next_letter_number(
    p_format text,
    p_year integer
) returns text
    language plpgsql stable
    set search_path to ''
    as $$
declare
  filled text := replace(p_format, '[year]', p_year::text);
  pattern text;
  serial numeric := 0;
  number text;
  restarted boolean := false;
  deleted text[];
begin
  -- read once: the audit log holds every change in the CRM
  deleted := array(select public.deleted_letter_numbers());
  if position('[sequence]' in filled) = 0 then
    -- a format without a sequence gets one only once its number is used up
    if not (filled = any (deleted))
      and not exists (select 1 from public.recommendation_letters l where l.letter_number = filled) then
      return filled;
    end if;
    filled := filled || '-[sequence]';
  end if;
  pattern := '^' || replace(
    regexp_replace(filled, '([.*+?^${}()|\[\]\\])', '\\\1', 'g'),
    '\[sequence\]', '([0-9]+)'
  ) || '$';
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

create or replace view public.vacancies_summary with (security_invoker = on) as
select
    -- listed, not j.*: the search column (08_search.sql) is not part of the view
    j.id,
    j.created_at,
    j.title,
    j.unit_id,
    j.pipeline_id,
    j.status,
    j.location,
    j.openings,
    j.skills,
    j.description,
    j.staff_id,
    j.opened_at,
    j.closed_at,
    j.closure_reason,
    j.decision_maker_id,
    j.is_public,
    j.position_code,
    j.who_can_apply,
    c.name as unit_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as recruiter_name,
    dm.name as decision_maker_name,
    coalesce((
        select jsonb_object_agg(counts.stage_id, counts.n)
        from (
            select a.stage_id, count(*) as n
            from public.applications a
                join public.pipeline_stages ps on ps.id = a.stage_id
            where a.vacancy_id = j.id and ps.kind not in ('declined')
            group by a.stage_id
        ) counts
    ), '{}'::jsonb) as stage_counts,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.vacancy_id = j.id and ps.kind not in ('recommended', 'declined')
    ) as active_count,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.vacancy_id = j.id and ps.kind = 'recommended'
    ) as placed_count,
    -- the opening date is the user's local one, which can be ahead of the server
    greatest(coalesce(j.closed_at, current_date) - j.opened_at, 0) as days_open,
    array_to_string(j.skills, ' ') as skills_text
from public.vacancies j
    left join public.units c on c.id = j.unit_id
    left join public.staff s on s.id = j.staff_id
    left join public.unit_contact_points dm on dm.id = j.decision_maker_id;
