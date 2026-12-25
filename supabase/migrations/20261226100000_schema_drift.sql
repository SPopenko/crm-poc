-- Brings the database back in line with supabase/schemas (#161, BR-M6, FR-L2).

-- The search column has no use in the summary view, and the schema files cannot
-- declare it there. A view cannot lose a column in place.
drop view public.jobs_summary;

create view public.jobs_summary with (security_invoker = on) as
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

revoke all on table public.jobs_summary from anon, authenticated;
grant all on table public.jobs_summary to authenticated;
grant all on table public.jobs_summary to service_role;

-- The resume text was saved but not read back: the screens read this view.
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
