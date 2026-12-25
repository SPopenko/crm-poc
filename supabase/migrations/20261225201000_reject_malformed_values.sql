--
-- Reject stored values that would stop shared screens from loading (#155):
-- dates the app and the views cannot handle, and unexpected shapes in the
-- jsonb and array columns the app reads as lists of objects.
--

-- An email entry without an address stays as it is instead of becoming null
CREATE OR REPLACE FUNCTION "public"."lowercase_email_jsonb"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.email_jsonb IS NOT NULL THEN
    NEW.email_jsonb = COALESCE((
      SELECT jsonb_agg(
        CASE WHEN jsonb_typeof(elem->'email') = 'string'
          THEN jsonb_set(elem, '{email}', to_jsonb(LOWER(elem->>'email')))
          ELSE elem
        END
      )
      FROM jsonb_array_elements(NEW.email_jsonb) AS elem
    ), '[]'::jsonb);
  END IF;
  RETURN NEW;
END;
$$;

alter table public.companies
    add constraint companies_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true)),
    add constraint companies_logo_check check (coalesce(jsonb_typeof(logo -> 'src'), 'null') in ('string', 'null'));

alter table public.contacts
    add constraint contacts_dates_check check (coalesce(first_seen >= '1800-01-01 00:00:00+00' and first_seen < '3000-01-01 00:00:00+00', true) and coalesce(last_seen >= '1800-01-01 00:00:00+00' and last_seen < '3000-01-01 00:00:00+00', true) and coalesce(available_from >= '1800-01-01' and available_from < '3000-01-01', true) and coalesce(consent_date >= '1800-01-01' and consent_date < '3000-01-01', true) and coalesce(date_of_birth >= '1800-01-01' and date_of_birth < '3000-01-01', true)),
    add constraint contacts_avatar_check check (coalesce(jsonb_typeof(avatar -> 'src'), 'null') in ('string', 'null')),
    add constraint contacts_email_jsonb_check check (email_jsonb is null or (jsonb_typeof(email_jsonb) = 'array' and not jsonb_path_exists(email_jsonb, 'strict $[*] ? (@.type() != "object" || (exists(@.email) && @.email.type() != "string" && @.email.type() != "null"))', '{}', true))),
    add constraint contacts_phone_jsonb_check check (phone_jsonb is null or (jsonb_typeof(phone_jsonb) = 'array' and not jsonb_path_exists(phone_jsonb, 'strict $[*] ? (@.type() != "object" || (exists(@.number) && @.number.type() != "string" && @.number.type() != "null"))', '{}', true))),
    add constraint contacts_skills_check check (case when coalesce(array_ndims(skills), 1) = 1 then array_position(skills, null) is null else false end);

alter table public.contact_notes
    add constraint contact_notes_dates_check check (coalesce(date >= '1800-01-01 00:00:00+00' and date < '3000-01-01 00:00:00+00', true)),
    add constraint contact_notes_attachments_check check (attachments is null or not jsonb_path_exists(to_jsonb(attachments), 'strict $[*] ? (@.type() != "object" || (exists(@.src) && @.src.type() != "string" && @.src.type() != "null") || (exists(@.title) && @.title.type() != "string" && @.title.type() != "null") || (exists(@.type) && @.type.type() != "string" && @.type.type() != "null"))', '{}', true));

alter table public.tasks
    add constraint tasks_dates_check check (coalesce(due_date >= '1800-01-01 00:00:00+00' and due_date < '3000-01-01 00:00:00+00', true) and coalesce(done_date >= '1800-01-01 00:00:00+00' and done_date < '3000-01-01 00:00:00+00', true) and coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true));

alter table public.jobs
    add constraint jobs_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true) and coalesce(opened_at >= '1800-01-01' and opened_at < '3000-01-01', true) and coalesce(closed_at >= '1800-01-01' and closed_at < '3000-01-01', true)),
    add constraint jobs_skills_check check (case when coalesce(array_ndims(skills), 1) = 1 then array_position(skills, null) is null else false end);

alter table public.applications
    add constraint applications_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true) and coalesce(stage_entered_at >= '1800-01-01 00:00:00+00' and stage_entered_at < '3000-01-01 00:00:00+00', true) and coalesce(submitted_at >= '1800-01-01 00:00:00+00' and submitted_at < '3000-01-01 00:00:00+00', true) and coalesce(rejected_at >= '1800-01-01 00:00:00+00' and rejected_at < '3000-01-01 00:00:00+00', true));

alter table public.application_stage_changes
    add constraint application_stage_changes_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true) and coalesce(changed_at >= '1800-01-01 00:00:00+00' and changed_at < '3000-01-01 00:00:00+00', true));

alter table public.interviews
    add constraint interviews_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true) and coalesce(scheduled_at >= '1800-01-01 00:00:00+00' and scheduled_at < '3000-01-01 00:00:00+00', true));

alter table public.recommendation_letters
    add constraint recommendation_letters_dates_check check (coalesce(created_at >= '1800-01-01 00:00:00+00' and created_at < '3000-01-01 00:00:00+00', true) and coalesce(issued_at >= '1800-01-01 00:00:00+00' and issued_at < '3000-01-01 00:00:00+00', true) and coalesce(decision_date >= '1800-01-01' and decision_date < '3000-01-01', true));

alter table public.sales
    add constraint sales_avatar_check check (coalesce(jsonb_typeof(avatar -> 'src'), 'null') in ('string', 'null'));

-- Search reads a bounded number of words, and only for signed-in users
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
