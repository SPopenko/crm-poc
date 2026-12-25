--
-- Views
-- This file declares all views in the public schema.
--

create or replace view public.activity_log with (security_invoker = on) as
select
    ('company.' || c.id || '.created') as id,
    'company.created' as type,
    c.created_at as date,
    c.id as company_id,
    c.sales_id,
    (to_jsonb(c.*) - 'fts')::json as company,
    null::json as contact,
    null::json as contact_note
from public.companies c
union all
select
    ('contact.' || co.id || '.created') as id,
    'contact.created' as type,
    co.first_seen as date,
    co.company_id,
    co.sales_id,
    null::json as company,
    (to_jsonb(co.*) - 'fts')::json as contact,
    null::json as contact_note
from public.contacts co
union all
select
    ('contactNote.' || cn.id || '.created') as id,
    'contactNote.created' as type,
    cn.date,
    co.company_id,
    cn.sales_id,
    null::json as company,
    null::json as contact,
    (to_jsonb(cn.*) - 'fts')::json as contact_note
from public.contact_notes cn
    left join public.contacts co on co.id = cn.contact_id;

create or replace view public.companies_summary with (security_invoker = on) as
select
    c.id,
    c.created_at,
    c.name,
    c.sector,
    c.size,
    c.linkedin_url,
    c.website,
    c.phone_number,
    c.address,
    c.zipcode,
    c.city,
    c.state_abbr,
    c.sales_id,
    c.context_links,
    c.country,
    c.description,
    c.revenue,
    c.tax_identifier,
    c.logo,
    c.unit_type,
    c.region,
    c.notes,
    count(distinct co.id) as nb_contacts,
    count(distinct j.id) filter (where j.status = 'active') as nb_open_jobs,
    (select count(*) from public.unit_contact_points cp where cp.company_id = c.id) as nb_contact_points,
    coalesce(array_remove(array_agg(distinct j.sales_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.sales_id is null) as nb_unassigned_open_jobs
from public.companies c
    left join public.contacts co on c.id = co.company_id
    left join public.jobs j on c.id = j.company_id
group by c.id;

create or replace view public.contacts_summary with (security_invoker = on) as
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
    co.has_newsletter,
    co.status,
    co.tags,
    co.company_id,
    co.sales_id,
    co.linkedin_url,
    co.email_jsonb,
    co.phone_jsonb,
    co.contact_type,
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
    c.name as company_name,
    count(distinct t.id) filter (where t.done_date is null) as nb_tasks,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.contact_id = co.id and ps.kind not in ('recommended', 'declined')
    ) as active_applications,
    co.intake,
    co.resume_text
from public.contacts co
    left join public.tasks t on co.id = t.contact_id
    left join public.companies c on co.company_id = c.id
group by co.id, c.name;

create or replace view public.jobs_summary with (security_invoker = on) as
select
    -- listed, not j.*: the search column (08_search.sql) is not part of the view
    j.id,
    j.created_at,
    j.title,
    j.company_id,
    j.pipeline_id,
    j.status,
    j.location,
    j.workplace,
    j.employment_type,
    j.salary_min,
    j.salary_max,
    j.openings,
    j.skills,
    j.description,
    j.sales_id,
    j.opened_at,
    j.closed_at,
    j.closure_reason,
    j.decision_maker_id,
    j.is_public,
    j.position_code,
    j.who_can_apply,
    c.name as company_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as recruiter_name,
    dm.name as decision_maker_name,
    coalesce((
        select jsonb_object_agg(counts.stage_id, counts.n)
        from (
            select a.stage_id, count(*) as n
            from public.applications a
                join public.pipeline_stages ps on ps.id = a.stage_id
            where a.job_id = j.id and ps.kind not in ('declined')
            group by a.stage_id
        ) counts
    ), '{}'::jsonb) as stage_counts,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.job_id = j.id and ps.kind not in ('recommended', 'declined')
    ) as active_count,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.job_id = j.id and ps.kind = 'recommended'
    ) as placed_count,
    (coalesce(j.closed_at, current_date) - j.opened_at) as days_open,
    array_to_string(j.skills, ' ') as skills_text
from public.jobs j
    left join public.companies c on c.id = j.company_id
    left join public.sales s on s.id = j.sales_id
    left join public.unit_contact_points dm on dm.id = j.decision_maker_id;

create or replace view public.applications_summary with (security_invoker = on) as
select
    a.*,
    co.first_name,
    co.last_name,
    co.avatar,
    co.title,
    co.location,
    j.title as job_title,
    j.status as job_status,
    j.company_id,
    j.sales_id as job_sales_id,
    c.name as company_name,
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
    join public.contacts co on co.id = a.contact_id
    join public.jobs j on j.id = a.job_id
    left join public.companies c on c.id = j.company_id
    join public.pipeline_stages ps on ps.id = a.stage_id;

create or replace view public.submissions with (security_invoker = on) as
select
    a.id,
    a.job_id,
    a.contact_id,
    a.stage_id,
    a.submitted_at,
    a.submitted_by,
    a.rejection_reason,
    a.rejected_at,
    co.first_name,
    co.last_name,
    co.avatar,
    j.title as job_title,
    j.company_id,
    c.name as company_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as submitted_by_name,
    ps.name as stage_name,
    ps.kind as stage_kind
from public.applications a
    join public.contacts co on co.id = a.contact_id
    join public.jobs j on j.id = a.job_id
    left join public.companies c on c.id = j.company_id
    left join public.sales s on s.id = a.submitted_by
    join public.pipeline_stages ps on ps.id = a.stage_id
where a.submitted_at is not null;

create or replace view public.init_state with (security_invoker = off) as
select count(sub.id) as is_initialized
from (
    select sales.id from public.sales limit 1
) sub;

create or replace view public.interviews_summary with (security_invoker = on) as
select
    i.*,
    a.job_id,
    a.contact_id,
    j.sales_id as job_sales_id,
    co.first_name,
    co.last_name,
    j.title as job_title,
    c.name as company_name
from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.contacts co on co.id = a.contact_id
    join public.jobs j on j.id = a.job_id
    left join public.companies c on c.id = j.company_id;

create or replace view public.recommendation_letters_summary with (security_invoker = on) as
select
    l.id,
    l.application_id,
    l.issued_at,
    j.sales_id as job_sales_id
from public.recommendation_letters l
    join public.applications a on a.id = l.application_id
    join public.jobs j on j.id = a.job_id;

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
