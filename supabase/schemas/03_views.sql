--
-- Views
-- This file declares all views in the public schema.
--

create or replace view public.activity_log with (security_invoker = on) as
select
    ('unit.' || c.id || '.created') as id,
    'unit.created' as type,
    c.created_at as date,
    c.id as unit_id,
    c.staff_id,
    (to_jsonb(c.*) - 'fts')::json as unit,
    null::json as candidate,
    null::json as candidate_note
from public.units c
union all
select
    ('candidate.' || co.id || '.created') as id,
    'candidate.created' as type,
    co.first_seen as date,
    co.unit_id,
    co.staff_id,
    null::json as unit,
    (to_jsonb(co.*) - 'fts')::json as candidate,
    null::json as candidate_note
from public.candidates co
union all
select
    ('candidateNote.' || cn.id || '.created') as id,
    'candidateNote.created' as type,
    cn.date,
    co.unit_id,
    cn.staff_id,
    null::json as unit,
    null::json as candidate,
    (to_jsonb(cn.*) - 'fts')::json as candidate_note
from public.candidate_notes cn
    left join public.candidates co on co.id = cn.candidate_id;

create or replace view public.units_summary with (security_invoker = on) as
select
    c.id,
    c.created_at,
    c.name,
    c.website,
    c.phone_number,
    c.address,
    c.city,
    c.staff_id,
    c.country,
    c.description,
    c.logo,
    c.unit_type,
    c.region,
    c.notes,
    count(distinct co.id) as nb_candidates,
    count(distinct j.id) filter (where j.status = 'active') as nb_open_vacancies,
    (select count(*) from public.unit_contact_points cp where cp.unit_id = c.id) as nb_contact_points,
    coalesce(array_remove(array_agg(distinct j.staff_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.staff_id is null) as nb_unassigned_open_vacancies
from public.units c
    left join public.candidates co on c.id = co.unit_id
    left join public.vacancies j on c.id = j.unit_id
group by c.id;

create or replace view public.candidates_summary with (security_invoker = on) as
select
    co.id,
    co.first_name,
    co.last_name,
    co.gender,
    co.title,
    co.background,
    co.avatar,
    co.first_seen,
    co.last_seen,
    co.status,
    co.tags,
    co.unit_id,
    co.staff_id,
    co.linkedin_url,
    co.email_jsonb,
    co.phone_jsonb,
    co.current_company,
    co.location,
    co.skills,
    co.expected_salary,
    co.available_from,
    co.source,
    co.consent_legal_basis,
    co.consent_date,
    co.resume,
    co.pronouns,
    co.date_of_birth,
    co.citizenship,
    co.civilian_job,
    co.city,
    co.document_type,
    co.document_number,
    co.consent_source,
    co.candidate_code,
    (jsonb_path_query_array(co.email_jsonb, '$[*]."email"'))::text as email_fts,
    (jsonb_path_query_array(co.phone_jsonb, '$[*]."number"'))::text as phone_fts,
    c.name as unit_name,
    count(distinct t.id) filter (where t.done_date is null) as nb_tasks,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.candidate_id = co.id and ps.kind not in ('recommended', 'declined')
    ) as active_applications,
    co.intake,
    co.resume_text,
    concat_ws(' ', co.city, co.location) as location_text
from public.candidates co
    left join public.tasks t on co.id = t.candidate_id
    left join public.units c on co.unit_id = c.id
group by co.id, c.name;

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

create or replace view public.applications_summary with (security_invoker = on) as
select
    a.*,
    co.first_name,
    co.last_name,
    co.avatar,
    co.title,
    co.location,
    j.title as vacancy_title,
    j.status as vacancy_status,
    j.unit_id,
    j.staff_id as vacancy_staff_id,
    c.name as unit_name,
    ps.name as stage_name,
    ps.kind as stage_kind,
    ps.position as stage_position,
    extract(day from now() - a.stage_entered_at)::integer as days_in_stage,
    (
        select min(i.scheduled_at)
        from public.interviews i
        where i.application_id = a.id and i.status = 'scheduled' and i.scheduled_at >= now()
    ) as next_interview_at,
    co.civilian_job,
    co.city
from public.applications a
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    join public.pipeline_stages ps on ps.id = a.stage_id;

create or replace view public.submissions with (security_invoker = on) as
select
    a.id,
    a.vacancy_id,
    a.candidate_id,
    a.stage_id,
    a.submitted_at,
    a.submitted_by,
    a.rejection_reason,
    a.rejected_at,
    co.first_name,
    co.last_name,
    co.avatar,
    j.title as vacancy_title,
    j.unit_id,
    c.name as unit_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as submitted_by_name,
    ps.name as stage_name,
    ps.kind as stage_kind
from public.applications a
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    left join public.staff s on s.id = a.submitted_by
    join public.pipeline_stages ps on ps.id = a.stage_id
where a.submitted_at is not null;

create or replace view public.init_state with (security_invoker = off) as
select count(sub.id) as is_initialized
from (
    select staff.id from public.staff limit 1
) sub;

create or replace view public.interviews_summary with (security_invoker = on) as
select
    i.*,
    a.vacancy_id,
    a.candidate_id,
    j.staff_id as vacancy_staff_id,
    co.first_name,
    co.last_name,
    j.title as vacancy_title,
    c.name as unit_name,
    ps.kind as stage_kind,
    j.status as vacancy_status
from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    join public.pipeline_stages ps on ps.id = a.stage_id;

create or replace view public.recommendation_letters_summary with (security_invoker = on) as
select
    l.id,
    l.application_id,
    l.issued_at,
    j.staff_id as vacancy_staff_id
from public.recommendation_letters l
    join public.applications a on a.id = l.application_id
    join public.vacancies j on j.id = a.vacancy_id;

-- Candidates per stage, counted in the database whatever the number of rows
create or replace view public.pipeline_stage_counts with (security_invoker = on) as
select a.stage_id as id, count(*) as nb
from public.applications a
group by a.stage_id;

-- Every skill of the talent pool, with the number of candidates who have it
create or replace view public.candidate_skills with (security_invoker = on) as
select s.skill as id, count(*) as nb,
    row_number() over (order by count(*) desc, s.skill) as rank
from public.candidates co
    cross join lateral unnest(co.skills) as s(skill)
where s.skill <> ''
group by s.skill;
