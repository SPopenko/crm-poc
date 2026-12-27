-- Drop the fields left over from the CRM template that nothing uses: none of
-- them is filled by any form of the app, and on production they are empty or
-- hold the column default.
-- Hand-written: the views and the generated search column depend on them.

drop view public.units_summary;
drop view public.candidates_summary;
drop view public.vacancies_summary;

-- The search column is generated from some of the dropped columns
alter table public.units drop column fts;

alter table public.units
    drop column sector,
    drop column size,
    drop column linkedin_url,
    drop column zipcode,
    drop column state_abbr,
    drop column context_links;
alter table public.candidates drop column has_newsletter;
alter table public.vacancies
    drop column workplace,
    drop column employment_type,
    drop column salary_min,
    drop column salary_max;
alter table public.pipeline_stages drop column sla_days;

alter table public.units add column fts tsvector generated always as (
    setweight(public.search_document(name), 'A')
    || public.search_document(description, website::text, phone_number, city)
) stored;
create index units_fts_idx on public.units using gin (fts);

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

grant all on table public.units_summary to authenticated;
grant all on table public.units_summary to service_role;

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
    co.resume_text
from public.candidates co
    left join public.tasks t on co.id = t.candidate_id
    left join public.units c on co.unit_id = c.id
group by co.id, c.name;

grant all on table public.candidates_summary to authenticated;
grant all on table public.candidates_summary to service_role;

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
    (coalesce(j.closed_at, current_date) - j.opened_at) as days_open,
    array_to_string(j.skills, ' ') as skills_text
from public.vacancies j
    left join public.units c on c.id = j.unit_id
    left join public.staff s on s.id = j.staff_id
    left join public.unit_contact_points dm on dm.id = j.decision_maker_id;

grant all on table public.vacancies_summary to authenticated;
grant all on table public.vacancies_summary to service_role;

CREATE OR REPLACE FUNCTION "public"."global_search"("query" "text", "resources" "text"[] DEFAULT NULL::"text"[], "max_results" integer DEFAULT 50) RETURNS TABLE("resource" "text", "record_id" bigint, "title" "text", "subtitle" "text", "candidate_id" bigint, "vacancy_id" bigint, "date" timestamp with time zone, "content" "text")
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO ''
    SET "plan_cache_mode" TO 'force_custom_plan'
    AS $$
#variable_conflict use_column
declare
    tsq tsquery := public.search_query(query);
    row_limit constant integer := least(coalesce(max_results, 50), 200);
begin
    if tsq is null or row_limit < 1 then
        return;
    end if;

    return query
    select resource, record_id, title, subtitle, candidate_id, vacancy_id, date, content
    from (
        (select 'units' as resource, c.id as record_id, c.name as title, c.city as subtitle,
            null::bigint as candidate_id, null::bigint as vacancy_id, c.created_at as date,
            concat_ws(' · ', c.description, c.website::text, c.phone_number, c.city) as content,
            ts_rank(c.fts, tsq) as rank
        from public.units c
        where (resources is null or 'units' = any(resources)) and c.fts @@ tsq
        order by rank desc, c.created_at desc
        limit row_limit)
        union all
        (select 'candidates', co.id, concat_ws(' ', co.first_name, co.last_name),
            (select cc.name from public.units cc where cc.id = co.unit_id), co.id, null::bigint, co.first_seen,
            concat_ws(' · ', co.candidate_code,
                (select string_agg(a.alias_code, ' ') from public.candidate_id_aliases a where a.candidate_id = co.id),
                co.document_number, co.title, co.background,
                (select string_agg(e ->> 'email', ' ') from jsonb_array_elements(co.email_jsonb) e),
                (select string_agg(p ->> 'number', ' ') from jsonb_array_elements(co.phone_jsonb) p)),
            ts_rank(co.fts, tsq) as rank
        from public.candidates co
        where (resources is null or 'candidates' = any(resources))
            and (co.fts @@ tsq
                -- a merged candidate stays findable by the ID it had before the merge
                or co.id in (select a.candidate_id from public.candidate_id_aliases a where public.search_document(a.alias_code) @@ tsq))
        order by rank desc, co.first_seen desc nulls last
        limit row_limit)
        union all
        (select 'vacancies', j.id, j.title,
            (select jc.name from public.units jc where jc.id = j.unit_id), null::bigint, j.id, j.created_at,
            concat_ws(' · ', variadic array[j.position_code, j.location, j.description] || j.skills),
            ts_rank(j.fts, tsq) as rank
        from public.vacancies j
        where (resources is null or 'vacancies' = any(resources)) and j.fts @@ tsq
        order by rank desc, j.created_at desc
        limit row_limit)
        union all
        (select 'tasks', t.id, left(t.text, 200),
            (select concat_ws(' ', tc.first_name, tc.last_name) from public.candidates tc where tc.id = t.candidate_id),
            t.candidate_id, null::bigint, t.created_at,
            concat_ws(' · ', t.text, t.type),
            0
        from public.tasks t
        where (resources is null or 'tasks' = any(resources)) and t.done_date is null and t.fts @@ tsq
        order by t.created_at desc
        limit row_limit)
        union all
        (select 'candidate_notes', cn.id, left(cn.text, 200),
            (select concat_ws(' ', nc.first_name, nc.last_name) from public.candidates nc where nc.id = cn.candidate_id),
            cn.candidate_id, null::bigint, cn.date,
            concat_ws(' · ', cn.text, public.search_attachment_titles(cn.attachments)),
            0
        from public.candidate_notes cn
        where (resources is null or 'candidate_notes' = any(resources)) and cn.fts @@ tsq
        order by cn.date desc nulls last
        limit row_limit)
    ) results
    order by rank desc, date desc nulls last;
end
$$;

-- Settings lists of the dropped columns
update public.configuration
set config = config - 'unitSectors' - 'workplaces' - 'employmentTypes'
where config ?| array['unitSectors', 'workplaces', 'employmentTypes'];
