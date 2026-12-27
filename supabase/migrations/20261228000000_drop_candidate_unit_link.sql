-- A candidate has no link to a unit: the employer is the text in
-- current_company. See adr/ADR-0252-candidate-employer-is-text.md
-- Hand-written: the data is copied first, and the views and global_search()
-- have to stop reading the column before it goes.

-- Keep the employer of the linked candidates. A filled current_company is never
-- overwritten. The audit trigger records each filled candidate.
do $$
begin
    if exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'candidates' and column_name = 'unit_id'
    ) then
        update public.candidates co
        set current_company = c.name
        from public.units c
        where co.unit_id = c.id
            and nullif(btrim(co.current_company), '') is null
            and nullif(btrim(c.name), '') is not null;
    end if;
end
$$;

-- Same columns, so it is replaced in place. unit_id stays for the unit page's
-- filter, but only the creation of a unit fills it.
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
    null::bigint as unit_id,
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
    null::bigint as unit_id,
    cn.staff_id,
    null::json as unit,
    null::json as candidate,
    (to_jsonb(cn.*) - 'fts')::json as candidate_note
from public.candidate_notes cn;

-- `create or replace view` cannot remove columns
drop view if exists public.units_summary;
-- search_candidates() returns rows of candidates_summary, so it goes first
drop function if exists public.search_candidates(text);
drop view if exists public.candidates_summary;

-- Postgres does not track what a plpgsql body reads: global_search() has to be
-- replaced here, or every search fails once the column is gone.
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
            co.current_company, co.id, null::bigint, co.first_seen,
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

-- Its foreign key and index go with it
alter table public.candidates drop column if exists unit_id;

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
    count(distinct j.id) filter (where j.status = 'active') as nb_open_vacancies,
    (select count(*) from public.unit_contact_points cp where cp.unit_id = c.id) as nb_contact_points,
    coalesce(array_remove(array_agg(distinct j.staff_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.staff_id is null) as nb_unassigned_open_vacancies
from public.units c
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
group by co.id;

grant all on table public.candidates_summary to authenticated;
grant all on table public.candidates_summary to service_role;

-- Dropped above with the view it returns: unchanged, see
-- adr/ADR-0207-candidate-search-function.md
CREATE OR REPLACE FUNCTION "public"."search_candidates"("query" "text") RETURNS SETOF "public"."candidates_summary"
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO ''
    SET "plan_cache_mode" TO 'force_custom_plan'
    AS $$
declare
    tsq constant tsquery := public.search_query(query);
    -- a candidate ID or a fragment of one: no spaces, e.g. "UA-1045" or "000318"
    code constant text := substring(btrim(query) from '^[A-Za-z0-9-]{3,}$');
begin
    return query
    select s.*
    from public.candidates_summary s
    where s.id = any (array(
        select c.id from public.candidates c
        where c.fts @@ tsq
            or c.candidate_code ilike '%' || code || '%'
            -- the number the public form gave the applicant
            or (code ilike 'a-%' and c.intake ->> 'reference' ilike '%' || code || '%')
        union
        select n.candidate_id from public.candidate_notes n where n.fts @@ tsq
        union
        -- a merged candidate stays findable by the ID it had before the merge
        select a.candidate_id from public.candidate_id_aliases a
        where public.search_document(a.alias_code) @@ tsq or a.alias_code ilike '%' || code || '%'
    ));
end
$$;

revoke execute on function public.search_candidates(text) from public, anon;
grant execute on function public.search_candidates(text) to authenticated, service_role;
