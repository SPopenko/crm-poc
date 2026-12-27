-- Drop unused database objects and rename misleading ones.

-- Views lose columns, which "create or replace view" cannot do. The candidate
-- search function returns the candidates view, so it goes and comes back with it.
drop function if exists public.search_candidates(text);
drop view if exists public.candidates_summary;
drop view if exists public.units_summary;
drop view if exists public.applications_summary;

alter table public.candidates drop column if exists expected_salary;
alter table public.pipelines drop column if exists archived_at;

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
    coalesce(array_remove(array_agg(distinct j.staff_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.staff_id is null) as nb_unassigned_open_vacancies
from public.units c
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
    co.staff_id,
    co.linkedin_url,
    co.email_jsonb,
    co.phone_jsonb,
    co.current_company,
    co.location,
    co.skills,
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

grant all on table public.units_summary to authenticated;
grant all on table public.units_summary to service_role;
grant all on table public.candidates_summary to authenticated;
grant all on table public.candidates_summary to service_role;
grant all on table public.applications_summary to authenticated;
grant all on table public.applications_summary to service_role;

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

-- The favicon lookup no longer reads the excluded domains
CREATE OR REPLACE FUNCTION "public"."get_domain_favicon"("domain_name" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $_$
declare domain_host text;

begin
    -- The database never requests the site itself: it only builds the address the
    -- browser loads, and only for a public host name (not an IP or a local name)
    domain_host = lower((regexp_match(domain_name, '^(?:https?://)?(?:[^@/\n]+@)?(?:www\.)?([^:/?#\n]+)', 'i'))[1]);
    if domain_host is null or domain_host !~ '^([[:alnum:]_-]+\.)+([[:alpha:]]{2,}|xn--[a-z0-9-]+)$' then
        return null;
    end if;

    return concat('https://favicon.show/', domain_host);
end;
$_$;

CREATE OR REPLACE FUNCTION "public"."handle_unit_saved"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare unit_logo text;

begin
    if new.logo is not null then
        return new;
    end if;

    unit_logo = get_domain_favicon(new.website);
    if unit_logo is null then
        return new;
    end if;

    new.logo = concat('{"src":"', unit_logo, '","title":"Unit favicon"}');
    return new;
end;
$$;

update public.units
set logo = jsonb_set(logo, '{title}', '"Unit favicon"')
where logo ->> 'title' = 'Company favicon';

-- Unused objects. Their policies, grants, triggers and sequences go with them.
drop table if exists public.applicant_source_archive;
drop table if exists public.favicons_excluded_domains;
drop function if exists public.can_work_application(bigint);
drop schema if exists private;

-- Renames: names only, no data is rewritten
alter table public.candidate_notes rename constraint "candidateNotes_pkey" to candidate_notes_pkey;
alter table public.candidate_notes rename constraint "candidateNotes_candidate_id_fkey" to candidate_notes_candidate_id_fkey;
alter table public.candidate_notes rename constraint "candidateNotes_staff_id_fkey" to candidate_notes_staff_id_fkey;
alter sequence if exists public."candidateNotes_id_seq" rename to candidate_notes_id_seq;

alter trigger on_public_candidate_notes_created_or_updated on public.candidate_notes rename to on_candidate_note_created;

alter policy "Enable insert for authenticated users only" on public.pipelines rename to "Pipeline insert: administrator";
alter policy "Enable update for authenticated users only" on public.pipelines rename to "Pipeline update: administrator";
alter policy "Enable delete for authenticated users only" on public.pipelines rename to "Pipeline delete: administrator";
alter policy "Enable insert for authenticated users only" on public.pipeline_stages rename to "Pipeline stage insert: administrator";
alter policy "Enable update for authenticated users only" on public.pipeline_stages rename to "Pipeline stage update: administrator";
alter policy "Enable delete for authenticated users only" on public.pipeline_stages rename to "Pipeline stage delete: administrator";

-- storage.objects belongs to the platform: policies are dropped and created
drop policy if exists "Attachments 1mt4rzk_0" on storage.objects;
drop policy if exists "Attachments 1mt4rzk_1" on storage.objects;
drop policy if exists "Attachment read: signed-in user" on storage.objects;
drop policy if exists "Attachment upload: signed-in user" on storage.objects;
create policy "Attachment read: signed-in user" on storage.objects for select to authenticated using (bucket_id = 'attachments');
create policy "Attachment upload: signed-in user" on storage.objects for insert to authenticated with check (bucket_id = 'attachments');
