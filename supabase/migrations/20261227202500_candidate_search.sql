-- Search also finds candidates by city and civilian job, the Location filter
-- reads the city too, and the candidates list search runs in the database.

-- A generated column cannot change its expression: drop it and add it again,
-- with the index and the statistics target that go with it.
drop index if exists public.candidates_fts_idx;
alter table public.candidates drop column fts;
alter table public.candidates add column fts tsvector generated always as (
    setweight(public.search_document(first_name, last_name), 'A')
    || public.search_document(
        variadic array[
            title,
            background,
            jsonb_path_query_array(email_jsonb, '$[*]."email"')::text,
            jsonb_path_query_array(phone_jsonb, '$[*]."number"')::text,
            current_company,
            location,
            city,
            civilian_job,
            resume_text,
            candidate_code,
            document_number
        ] || skills
    )
) stored;
create index candidates_fts_idx on public.candidates using gin (fts);
alter table public.candidates alter column fts set statistics 10000;
-- the planner has no statistics on the new column until it is analyzed
analyze public.candidates;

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

-- The candidates list search. Returns the candidates that match, so PostgREST
-- can apply the other filters, sort, page and count all of them. A row matches
-- through its own fields, one of its notes, or an ID it had before a merge.
--
-- plpgsql, so that search_query() runs once: inlined as SQL it ran once per
-- row. "= any (array(...))" lets the ids be pushed into the grouped view.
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
