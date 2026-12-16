-- Global search also finds candidates by candidate ID (including merged aliases)
-- and document number, and vacancies by position code.

drop index if exists public.contacts_fts_idx;
alter table public.contacts drop column fts;
alter table public.contacts add column fts tsvector generated always as (
    setweight(public.search_document(first_name, last_name), 'A')
    || public.search_document(
        variadic array[
            title,
            background,
            jsonb_path_query_array(email_jsonb, '$[*]."email"')::text,
            jsonb_path_query_array(phone_jsonb, '$[*]."number"')::text,
            current_company,
            location,
            resume_text,
            candidate_code,
            document_number
        ] || skills
    )
) stored;
create index contacts_fts_idx on public.contacts using gin (fts);
alter table public.contacts alter column fts set statistics 10000;

drop index if exists public.jobs_fts_idx;
alter table public.jobs drop column fts;
alter table public.jobs add column fts tsvector generated always as (
    setweight(public.search_document(title), 'A')
    || public.search_document(variadic array[position_code, location, description] || skills)
) stored;
create index jobs_fts_idx on public.jobs using gin (fts);

CREATE OR REPLACE FUNCTION "public"."global_search"("query" "text", "resources" "text"[] DEFAULT NULL::"text"[], "max_results" integer DEFAULT 50) RETURNS TABLE("resource" "text", "record_id" bigint, "title" "text", "subtitle" "text", "contact_id" bigint, "job_id" bigint, "date" timestamp with time zone, "content" "text")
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
    select resource, record_id, title, subtitle, contact_id, job_id, date, content
    from (
        (select 'companies' as resource, c.id as record_id, c.name as title, c.sector as subtitle,
            null::bigint as contact_id, null::bigint as job_id, c.created_at as date,
            concat_ws(' · ', c.sector, c.description, c.website::text, c.phone_number, c.zipcode, c.city, c.state_abbr) as content,
            ts_rank(c.fts, tsq) as rank
        from public.companies c
        where (resources is null or 'companies' = any(resources)) and c.fts @@ tsq
        order by rank desc, c.created_at desc
        limit row_limit)
        union all
        (select 'contacts', co.id, concat_ws(' ', co.first_name, co.last_name),
            (select cc.name from public.companies cc where cc.id = co.company_id), co.id, null::bigint, co.first_seen,
            concat_ws(' · ', co.candidate_code,
                (select string_agg(a.alias_code, ' ') from public.candidate_id_aliases a where a.contact_id = co.id),
                co.document_number, co.title, co.background,
                (select string_agg(e ->> 'email', ' ') from jsonb_array_elements(co.email_jsonb) e),
                (select string_agg(p ->> 'number', ' ') from jsonb_array_elements(co.phone_jsonb) p)),
            ts_rank(co.fts, tsq) as rank
        from public.contacts co
        where (resources is null or 'contacts' = any(resources))
            and (co.fts @@ tsq
                -- a merged candidate stays findable by the ID it had before the merge
                or co.id in (select a.contact_id from public.candidate_id_aliases a where public.search_document(a.alias_code) @@ tsq))
        order by rank desc, co.first_seen desc nulls last
        limit row_limit)
        union all
        (select 'jobs', j.id, j.title,
            (select jc.name from public.companies jc where jc.id = j.company_id), null::bigint, j.id, j.created_at,
            concat_ws(' · ', variadic array[j.position_code, j.location, j.description] || j.skills),
            ts_rank(j.fts, tsq) as rank
        from public.jobs j
        where (resources is null or 'jobs' = any(resources)) and j.fts @@ tsq
        order by rank desc, j.created_at desc
        limit row_limit)
        union all
        (select 'tasks', t.id, left(t.text, 200),
            (select concat_ws(' ', tc.first_name, tc.last_name) from public.contacts tc where tc.id = t.contact_id),
            t.contact_id, null::bigint, t.created_at,
            concat_ws(' · ', t.text, t.type),
            0
        from public.tasks t
        where (resources is null or 'tasks' = any(resources)) and t.done_date is null and t.fts @@ tsq
        order by t.created_at desc
        limit row_limit)
        union all
        (select 'contact_notes', cn.id, left(cn.text, 200),
            (select concat_ws(' ', nc.first_name, nc.last_name) from public.contacts nc where nc.id = cn.contact_id),
            cn.contact_id, null::bigint, cn.date,
            concat_ws(' · ', cn.text, public.search_attachment_titles(cn.attachments)),
            0
        from public.contact_notes cn
        where (resources is null or 'contact_notes' = any(resources)) and cn.fts @@ tsq
        order by cn.date desc nulls last
        limit row_limit)
    ) results
    order by rank desc, date desc nulls last;
end
$$;
