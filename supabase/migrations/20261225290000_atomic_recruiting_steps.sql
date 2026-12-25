-- Atomic recruiting steps, complete counts, indexes and cheaper permission checks (#156, #148)

-- Recruiting steps. Each runs as the caller (no SECURITY DEFINER), so row level
-- security and the stamping triggers apply, and is one transaction: it either
-- completes or changes nothing.

create or replace function public.move_application(
    p_application_id bigint,
    p_stage_id bigint,
    p_index integer default 0,
    p_rejection_reason text default null,
    p_note text default null,
    p_note_type text default null
) returns public.applications
    language plpgsql
    set search_path to ''
    as $$
declare
  application public.applications;
  job public.jobs;
  stage public.pipeline_stages;
  moved public.applications;
begin
  select * into application from public.applications where id = p_application_id;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if not public.can_work_vacancy(application.job_id) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  -- the vacancy is locked first, so it cannot close halfway through a move
  select * into job from public.jobs where id = application.job_id for share;
  if job.status is distinct from 'active' then
    raise exception 'The vacancy is closed' using errcode = '42501';
  end if;
  select * into application from public.applications where id = p_application_id for update;
  select * into stage from public.pipeline_stages where id = p_stage_id;
  if stage.pipeline_id is distinct from job.pipeline_id then
    raise exception 'The target stage must belong to the same pipeline';
  end if;
  if stage.kind = 'declined' and coalesce(p_rejection_reason, '') = '' then
    raise exception 'A rejection reason is required';
  end if;

  update public.applications set
    stage_id = stage.id,
    stage_entered_at = now(),
    index = coalesce(p_index, 0),
    rejection_reason = case when stage.kind = 'declined' then p_rejection_reason end,
    rejected_at = case when stage.kind = 'declined' then now() end
  where id = application.id
  returning * into moved;

  insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, sales_id)
  values (application.id, application.stage_id, stage.id, stage.name, public.current_sales_id());

  if coalesce(p_note, '') <> '' then
    insert into public.contact_notes (contact_id, application_id, text, type, sales_id)
    values (application.contact_id, application.id, p_note, coalesce(p_note_type, 'note'), public.current_sales_id());
  end if;
  return moved;
end;
$$;

create or replace function public.add_candidates_to_job(
    p_job_id bigint,
    p_contact_ids bigint[],
    p_source text default null
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  job public.jobs;
  entry public.pipeline_stages;
  application public.applications;
  candidate_id bigint;
  added jsonb := '[]';
  skipped jsonb := '[]';
begin
  if not public.can_work_vacancy(p_job_id) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  select * into job from public.jobs where id = p_job_id for share;
  if job.status is distinct from 'active' then
    raise exception 'The vacancy is closed' using errcode = '42501';
  end if;
  select * into entry from public.pipeline_stages s
    where s.pipeline_id = job.pipeline_id
    order by (s.kind <> 'in_progress'), s.position
    limit 1;
  if not found then
    raise exception 'This pipeline has no stage to add candidates to';
  end if;

  for candidate_id in
    select r.id from unnest(p_contact_ids) with ordinality as r(id, position)
    group by r.id order by min(r.position)
  loop
    insert into public.applications (job_id, contact_id, stage_id, source, sales_id)
    values (
      job.id, candidate_id, entry.id,
      coalesce(p_source, (select c.source from public.contacts c where c.id = candidate_id)),
      public.current_sales_id()
    )
    on conflict (job_id, contact_id) do nothing
    returning * into application;
    if not found then
      skipped := skipped || to_jsonb(candidate_id);
      continue;
    end if;
    insert into public.application_stage_changes (application_id, to_stage_id, to_stage_name, sales_id)
    values (application.id, entry.id, entry.name, public.current_sales_id());
    added := added || to_jsonb(application);
  end loop;
  return jsonb_build_object('added', added, 'skippedContactIds', skipped);
end;
$$;

create or replace function public.close_vacancy(
    p_job_id bigint,
    p_status text default 'filled',
    p_closure_reason text default null,
    p_decline_rest boolean default true,
    p_rejection_reason text default 'position-filled'
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  job public.jobs;
  rejected public.pipeline_stages;
  application public.applications;
  rejected_count integer := 0;
begin
  if p_status not in ('filled', 'cancelled') then
    raise exception 'A vacancy is closed as filled or cancelled';
  end if;
  select * into job from public.jobs where id = p_job_id;
  if not found then
    raise exception 'Vacancy not found' using errcode = 'P0002';
  end if;
  if job.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;
  -- row level security hides another recruiter's vacancy from the lock
  select * into job from public.jobs where id = p_job_id for update;
  if not found then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  if job.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;

  if p_decline_rest then
    select * into rejected from public.pipeline_stages s
      where s.pipeline_id = job.pipeline_id and s.kind = 'declined'
      order by s.position limit 1;
    for application in
      select a.* from public.applications a
        join public.pipeline_stages s on s.id = a.stage_id
      where a.job_id = job.id and s.kind not in ('recommended', 'declined')
      order by a.id
    loop
      if not public.can_work_vacancy(job.id) then
        raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
      end if;
      if rejected.id is null then
        raise exception 'This pipeline has no rejected stage';
      end if;
      update public.applications set
        stage_id = rejected.id,
        stage_entered_at = now(),
        index = 0,
        rejection_reason = p_rejection_reason,
        rejected_at = now()
      where id = application.id;
      insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, sales_id)
      values (application.id, application.stage_id, rejected.id, rejected.name, public.current_sales_id());
      rejected_count := rejected_count + 1;
    end loop;
  end if;

  update public.jobs set
    status = p_status,
    closed_at = coalesce(closed_at, current_date),
    closure_reason = coalesce(p_closure_reason, closure_reason)
  where id = job.id
  returning * into job;
  return jsonb_build_object('job', to_jsonb(job), 'rejectedCount', rejected_count);
end;
$$;

create or replace function public.replace_pipeline_stage(
    p_stage_id bigint,
    p_target_stage_id bigint
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  stage public.pipeline_stages;
  target public.pipeline_stages;
  application public.applications;
  moved_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can replace a stage' using errcode = '42501';
  end if;
  select * into stage from public.pipeline_stages where id = p_stage_id for update;
  select * into target from public.pipeline_stages where id = p_target_stage_id for share;
  if stage.id is null or target.id is null then
    raise exception 'Stage not found' using errcode = 'P0002';
  end if;
  if stage.id = target.id or stage.pipeline_id <> target.pipeline_id then
    raise exception 'The target stage must belong to the same pipeline';
  end if;

  for application in
    select * from public.applications where stage_id = stage.id order by id for update
  loop
    update public.applications set
      stage_id = target.id,
      stage_entered_at = now(),
      index = 0,
      rejection_reason = case when target.kind = 'declined' then coalesce(application.rejection_reason, 'other') end,
      rejected_at = case when target.kind = 'declined' then now() end
    where id = application.id;
    insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, sales_id)
    values (application.id, stage.id, target.id, target.name, public.current_sales_id());
    moved_count := moved_count + 1;
  end loop;

  delete from public.pipeline_stages where id = stage.id;
  return jsonb_build_object('movedCount', moved_count);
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
begin
  if position('[sequence]' in filled) = 0 then
    return filled;
  end if;
  select coalesce(max(found.value), 0) into serial
  from (
    select (regexp_match(l.letter_number, pattern))[1]::numeric as value
    from public.recommendation_letters l
  ) found
  -- a number typed far out of range does not move the sequence
  where found.value <= 999999999;
  serial := serial + 1;
  return replace(filled, '[sequence]', lpad(serial::text, greatest(4, length(serial::text)), '0'));
end;
$$;

-- The letter, the move to Recommended and, when asked, the close of the vacancy
create or replace function public.issue_recommendation_letter(
    p_application_id bigint,
    p_stage_id bigint,
    p_decision_date date,
    p_body text,
    p_comment text default null,
    p_unit_name text default null,
    p_signed_by text default null,
    p_letter_number text default null,
    p_number_format text default 'RL-[year]-[sequence]',
    p_close_vacancy boolean default false,
    p_decline_rest boolean default true,
    p_closure_reason text default null,
    p_rejection_reason text default 'position-filled'
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  application public.applications;
  letter public.recommendation_letters;
  number text := nullif(trim(p_letter_number), '');
begin
  if not exists (select 1 from public.pipeline_stages s where s.id = p_stage_id and s.kind = 'recommended') then
    raise exception 'A letter is issued for a move to Recommended';
  end if;
  select * into application from public.applications where id = p_application_id;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if p_close_vacancy then
    -- take the strongest lock first: two letters of one vacancy cannot deadlock
    perform 1 from public.jobs where id = application.job_id for update;
  end if;
  application := public.move_application(p_application_id, p_stage_id);

  if number is null then
    -- numbers are handed out one at a time until the transaction ends
    perform pg_advisory_xact_lock(hashtext('recommendation_letter_number'));
    number := public.next_letter_number(p_number_format, extract(year from p_decision_date)::integer);
  end if;
  insert into public.recommendation_letters (
    application_id, contact_id, job_id, letter_number, decision_date, comment,
    body, unit_name, signed_by, prepared_by, issued_by
  )
  values (
    application.id, application.contact_id, application.job_id, number, p_decision_date, p_comment,
    p_body, p_unit_name, p_signed_by,
    (select s.first_name || ' ' || s.last_name from public.sales s where s.id = public.current_sales_id()),
    public.current_sales_id()
  )
  returning * into letter;

  if p_close_vacancy then
    perform public.close_vacancy(application.job_id, 'filled', p_closure_reason, p_decline_rest, p_rejection_reason);
  end if;
  return jsonb_build_object('letter', to_jsonb(letter));
end;
$$;

-- New positions of board cards, in one request
create or replace function public.reorder_applications(
    p_ids bigint[],
    p_indexes integer[]
) returns void
    language plpgsql
    set search_path to ''
    as $$
declare
  updated integer;
begin
  update public.applications a set index = u.position
  from unnest(p_ids, p_indexes) as u(id, position), public.jobs j
  where a.id = u.id and j.id = a.job_id and j.status = 'active';
  get diagnostics updated = row_count;
  if updated <> cardinality(p_ids) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.move_application(bigint, bigint, integer, text, text, text) from public, anon;
grant execute on function public.move_application(bigint, bigint, integer, text, text, text) to authenticated, service_role;
revoke all on function public.add_candidates_to_job(bigint, bigint[], text) from public, anon;
grant execute on function public.add_candidates_to_job(bigint, bigint[], text) to authenticated, service_role;
revoke all on function public.close_vacancy(bigint, text, text, boolean, text) from public, anon;
grant execute on function public.close_vacancy(bigint, text, text, boolean, text) to authenticated, service_role;
revoke all on function public.replace_pipeline_stage(bigint, bigint) from public, anon;
grant execute on function public.replace_pipeline_stage(bigint, bigint) to authenticated, service_role;
revoke all on function public.next_letter_number(text, integer) from public, anon;
grant execute on function public.next_letter_number(text, integer) to authenticated, service_role;
revoke all on function public.issue_recommendation_letter(bigint, bigint, date, text, text, text, text, text, text, boolean, boolean, text, text) from public, anon;
grant execute on function public.issue_recommendation_letter(bigint, bigint, date, text, text, text, text, text, text, boolean, boolean, text, text) to authenticated, service_role;
revoke all on function public.reorder_applications(bigint[], integer[]) from public, anon;
grant execute on function public.reorder_applications(bigint[], integer[]) to authenticated, service_role;

-- Candidates per stage, counted in the database whatever the number of rows
create or replace view public.pipeline_stage_counts with (security_invoker = on) as
select a.stage_id as id, count(*) as nb
from public.applications a
group by a.stage_id;

-- Every skill of the talent pool, with the number of candidates who have it
create or replace view public.candidate_skills with (security_invoker = on) as
select s.skill as id, count(*) as nb,
    row_number() over (order by count(*) desc, s.skill) as rank
from public.contacts co
    cross join lateral unnest(co.skills) as s(skill)
where co.contact_type = 'candidate' and s.skill <> ''
group by s.skill;

revoke all on table public.pipeline_stage_counts from anon, authenticated;
grant select on table public.pipeline_stage_counts to authenticated;
grant all on table public.pipeline_stage_counts to service_role;
revoke all on table public.candidate_skills from anon, authenticated;
grant select on table public.candidate_skills to authenticated;
grant all on table public.candidate_skills to service_role;

-- Foreign keys used by joins and cascades
create index companies_sales_id_idx on public.companies using btree (sales_id);
create index contacts_sales_id_idx on public.contacts using btree (sales_id);
create index contact_notes_sales_id_idx on public.contact_notes using btree (sales_id);
create index tasks_contact_id_idx on public.tasks using btree (contact_id);
create index jobs_pipeline_id_idx on public.jobs using btree (pipeline_id);
create index jobs_sales_id_idx on public.jobs using btree (sales_id);
create index applications_submitted_by_idx on public.applications using btree (submitted_by);
create index applications_sales_id_idx on public.applications using btree (sales_id);
create index application_stage_changes_from_stage_id_idx on public.application_stage_changes using btree (from_stage_id);
create index application_stage_changes_to_stage_id_idx on public.application_stage_changes using btree (to_stage_id);
create index application_stage_changes_sales_id_idx on public.application_stage_changes using btree (sales_id);
create index interviews_stage_id_idx on public.interviews using btree (stage_id);
create index interviews_sales_id_idx on public.interviews using btree (sales_id);
create index recommendation_letters_job_id_idx on public.recommendation_letters using btree (job_id);

-- The same rules, with the helpers evaluated once per statement, not per row
alter policy "Company delete: administrator" on public.companies
    using ((select public.is_admin()));
alter policy "Contact delete: administrator" on public.contacts
    using ((select public.is_admin()));
alter policy "Contact Notes Update policy" on public.contact_notes
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
alter policy "Contact Notes Delete Policy" on public.contact_notes
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
alter policy "Task Update Policy" on public.tasks
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
alter policy "Task Delete Policy" on public.tasks
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
alter policy "Enable insert for authenticated users only" on public.pipelines
    with check ((select public.is_admin()));
alter policy "Enable update for authenticated users only" on public.pipelines
    using ((select public.is_admin())) with check ((select public.is_admin()));
alter policy "Enable delete for authenticated users only" on public.pipelines
    using ((select public.is_admin()));
alter policy "Enable insert for authenticated users only" on public.pipeline_stages
    with check ((select public.is_admin()));
alter policy "Enable update for authenticated users only" on public.pipeline_stages
    using ((select public.is_admin())) with check ((select public.is_admin()));
alter policy "Enable delete for authenticated users only" on public.pipeline_stages
    using ((select public.is_admin()));
alter policy "Enable insert for authenticated users only" on public.jobs
    with check ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()));
alter policy "Vacancy update: administrator or working recruiter" on public.jobs
    using ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()))
    with check ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()));
alter policy "Vacancy delete: administrator or working recruiter" on public.jobs
    using ((select public.is_admin()) or (
        sales_id = (select public.current_sales_id())
        and status = 'active'
        and not exists (select 1 from public.applications a where a.job_id = jobs.id)
    ));
alter policy "Application insert: administrator or working recruiter" on public.applications
    with check ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));
alter policy "Application update: administrator or working recruiter" on public.applications
    using ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));
alter policy "Application delete: administrator or working recruiter" on public.applications
    using ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));
alter policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Interview insert: administrator or working recruiter" on public.interviews
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Interview update: administrator or working recruiter" on public.interviews
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Interview delete: administrator or working recruiter" on public.interviews
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Enable insert for admins" on public.configuration
    with check ((select public.is_admin()));
alter policy "Enable update for admins" on public.configuration
    using ((select public.is_admin())) with check ((select public.is_admin()));
alter policy "Letter insert: administrator or working recruiter" on public.recommendation_letters
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Letter update: administrator or working recruiter" on public.recommendation_letters
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Letter delete: administrator or working recruiter" on public.recommendation_letters
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
alter policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points
    using ((select public.is_admin()) or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> (select public.current_sales_id())
    ))
    with check (true);
alter policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points
    using ((select public.is_admin()) or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> (select public.current_sales_id())
    ));
alter policy "Enable read access for authenticated users" on public.audit_log
    using ((select public.is_admin()) or (
        entity in ('contact', 'job', 'application')
        and action in ('update', 'merge', 'assign')
        and coalesce(field, '') not in ('document_number', 'date_of_birth', 'intake', 'merged_contact', 'merged_into')
    ));
