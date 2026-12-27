--
-- Global search
-- Each searchable table carries a generated tsvector column with a GIN index,
-- and global_search() queries them through RLS (security invoker), so search
-- visibility always follows the table policies.
--

create extension if not exists "unaccent" with schema "extensions";

-- unaccent() is only STABLE (its dictionary could change), which generated
-- columns reject. The dictionary is fixed here, so the wrapper is immutable.
CREATE OR REPLACE FUNCTION "public"."search_unaccent"("value" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE STRICT PARALLEL SAFE
    SET "search_path" TO ''
    AS $$ select extensions.unaccent('extensions.unaccent'::regdictionary, value) $$;

-- Documents and queries are normalized the same way: unaccented, lowercased,
-- split on anything that is not a letter or a digit. So "hélène.dupont@acme.fr"
-- indexes as helene, dupont, acme, fr and any of those prefixes finds it.
CREATE OR REPLACE FUNCTION "public"."search_document"(VARIADIC "parts" "text"[]) RETURNS "tsvector"
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    SET "search_path" TO ''
    AS $$
        select to_tsvector(
            'simple'::regconfig,
            regexp_replace(public.search_unaccent(array_to_string(parts, ' ')), '[^[:alnum:]]+', ' ', 'g')
        )
    $$;

-- Only the first 10 words of the first 200 characters are searched: an
-- unbounded query is very costly to plan.
-- Every word of the query must match, each one as a prefix: "tho dup" finds
-- "Thomas Dupont". Returns null (matching nothing) for a blank query.
CREATE OR REPLACE FUNCTION "public"."search_query"("query" "text") RETURNS "tsquery"
    LANGUAGE "sql" IMMUTABLE STRICT PARALLEL SAFE
    SET "search_path" TO ''
    AS $$
        select to_tsquery('simple'::regconfig, string_agg(word || ':*', ' & ' order by position))
        from (
            select word, min(position) as position
            from regexp_split_to_table(lower(public.search_unaccent(left(query, 200))), '[^[:alnum:]]+')
                with ordinality as words(word, position)
            where word <> ''
            group by word
            order by min(position)
            limit 10
        ) as limited
    $$;

revoke execute on function public.search_query(text) from public, anon;
grant execute on function public.search_query(text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION "public"."search_attachment_titles"("attachments" "jsonb"[]) RETURNS "text"
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    SET "search_path" TO ''
    AS $$ select string_agg(attachment ->> 'title', ' ') from unnest(attachments) as attachment $$;

alter table public.units add column fts tsvector generated always as (
    setweight(public.search_document(name), 'A')
    || public.search_document(description, website::text, phone_number, city)
) stored;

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

alter table public.vacancies add column fts tsvector generated always as (
    setweight(public.search_document(title), 'A')
    || public.search_document(variadic array[position_code, location, description] || skills)
) stored;

alter table public.tasks add column fts tsvector generated always as (
    public.search_document(text, type)
) stored;

alter table public.candidate_notes add column fts tsvector generated always as (
    public.search_document(text, public.search_attachment_titles(attachments))
) stored;


-- Partial indexes mirror what global_search() returns: open tasks.
create index units_fts_idx on public.units using gin (fts);
create index candidates_fts_idx on public.candidates using gin (fts);
create index vacancies_fts_idx on public.vacancies using gin (fts);
create index tasks_fts_idx on public.tasks using gin (fts) where done_date is null;
create index candidate_notes_fts_idx on public.candidate_notes using gin (fts);

-- A word found in most rows (a common word, a 2-letter prefix) makes the GIN
-- path fetch and sort every match. Walking a date index backwards instead stops
-- at the first max_results matches. The planner picks between the two per
-- query, which needs fine-grained lexeme statistics on the large tables. This
-- only applies to tasks and notes: global_search() ranks the other resources
-- by relevance, which needs every match.
create index candidates_first_seen_idx on public.candidates using btree (first_seen desc nulls last);
create index tasks_open_created_at_idx on public.tasks using btree (created_at desc) where done_date is null;
create index candidate_notes_date_idx on public.candidate_notes using btree (date desc nulls last);

alter table public.candidates alter column fts set statistics 10000;
alter table public.tasks alter column fts set statistics 10000;
alter table public.candidate_notes alter column fts set statistics 10000;

-- Units, candidates and vacancies are ranked by relevance (ts_rank): their name
-- is weighted A in fts, so a candidate named John Doe ranks before one whose
-- background mentions John Doe. Ties, tasks and notes go newest first.
--
-- Each branch takes its own max_results best matches (at most 200), so the
-- union never holds more than 5 * max_results rows, and the lookups that build
-- display labels only run on those. The cap is per resource, not overall: an
-- old candidate must not be crowded out by newer notes that mention its name.
-- `content` carries the searched fields in their original form, so the client
-- can show and highlight where the words matched.
--
-- force_custom_plan plans each call with the actual query: with a generic plan
-- the planner could not tell a rare word (use the GIN index) from a common one
-- (walk the date index), and could not skip the resources left out.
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

revoke execute on function public.global_search(text, text[], integer) from public, anon;
grant execute on function public.global_search(text, text[], integer) to authenticated, service_role;

-- The candidates list search. Returns the candidates that match, so PostgREST
-- can apply the other filters, sort, page and count all of them. A row matches
-- through its own fields, one of its notes, or an ID it had before a merge.
-- See adr/ADR-0207-candidate-search-function.md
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

-- Search helpers: not callable while signed out
revoke all on function public.search_attachment_titles(jsonb[]) from public, anon;
revoke all on function public.search_document(text[]) from public, anon;
revoke all on function public.search_unaccent(text) from public, anon;
