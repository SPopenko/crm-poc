-- Recruiter permissions (#154): authorship, vacancy and unit rules, privileges.

-- The database no longer requests websites itself (BS-F5, FS-F47, BR-L6)
CREATE OR REPLACE FUNCTION "public"."get_domain_favicon"("domain_name" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $_$
declare domain_host text;

begin
    if exists (select from favicons_excluded_domains as fav where fav.domain = domain_name) then
        return null;
    end if;

    -- The database never requests the site itself: it only builds the address the
    -- browser loads, and only for a public host name (not an IP or a local name)
    domain_host = lower((regexp_match(domain_name, '^(?:https?://)?(?:[^@/\n]+@)?(?:www\.)?([^:/?#\n]+)', 'i'))[1]);
    if domain_host is null or domain_host !~ '^([[:alnum:]_-]+\.)+([[:alpha:]]{2,}|xn--[a-z0-9-]+)$' then
        return null;
    end if;

    return concat('https://favicon.show/', domain_host);
end;
$_$;
drop extension if exists "http";

-- The triggers below run with the caller's own role (no SECURITY DEFINER), so
-- current_user tells a request of a signed-in user from the server's own writes
-- (public form, merge, seed, foreign key actions), which are left as they are.

CREATE OR REPLACE FUNCTION "public"."enforce_author"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.sales_id := public.current_sales_id();
    else
      new.sales_id := old.sales_id;
    end if;
  elsif tg_op = 'INSERT' and new.sales_id is null then
    new.sales_id := public.current_sales_id();
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."stamp_stage_change"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user = 'authenticated' then
    new.changed_at := now();
    new.created_at := now();
    new.to_stage_name := coalesce(
      (select s.name from public.pipeline_stages s where s.id = new.to_stage_id),
      new.to_stage_name
    );
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."stamp_submission"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  is_submitted boolean;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  is_submitted := exists (
    select 1 from public.pipeline_stages s where s.id = new.stage_id and s.kind = 'interview'
  );
  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.submitted_at := null;
      new.submitted_by := null;
    end if;
  elsif not public.is_admin() then
    new.submitted_at := old.submitted_at;
    new.submitted_by := old.submitted_by;
  end if;
  -- the first entry into an interview stage is the submission
  if is_submitted and new.submitted_at is null then
    new.submitted_at := now();
    new.submitted_by := public.current_sales_id();
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."stamp_letter"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  -- a letter is always about the candidate and vacancy of its application
  select a.contact_id, a.job_id into new.contact_id, new.job_id
    from public.applications a where a.id = new.application_id;
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.issued_by := public.current_sales_id();
      new.prepared_by := (
        select s.first_name || ' ' || s.last_name from public.sales s where s.id = new.issued_by
      );
      new.issued_at := now();
      new.created_at := now();
    else
      new.issued_by := old.issued_by;
      new.prepared_by := old.prepared_by;
      new.issued_at := old.issued_at;
      new.created_at := old.created_at;
    end if;
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."protect_closed_vacancy"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user = 'authenticated' and old.status <> 'active' then
    if new.status is distinct from old.status then
      raise exception 'A closed vacancy is not reopened' using errcode = '42501';
    end if;
    if not public.is_admin() then
      raise exception 'Only an administrator can edit a closed vacancy' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger set_contact_notes_sales_id_trigger
    before insert or update on public.contact_notes
    for each row execute function public.enforce_author();

create or replace trigger set_task_sales_id_trigger
    before insert or update on public.tasks
    for each row execute function public.enforce_author();

create or replace trigger set_applications_sales_id_trigger
    before insert or update on public.applications
    for each row execute function public.enforce_author();

create or replace trigger set_application_stage_changes_sales_id_trigger
    before insert or update on public.application_stage_changes
    for each row execute function public.enforce_author();

create or replace trigger set_interviews_sales_id_trigger
    before insert or update on public.interviews
    for each row execute function public.enforce_author();

create or replace trigger stamp_stage_change_trigger
    before insert on public.application_stage_changes
    for each row execute function public.stamp_stage_change();

create or replace trigger stamp_submission_trigger
    before insert or update on public.applications
    for each row execute function public.stamp_submission();

create or replace trigger stamp_letter_trigger
    before insert or update on public.recommendation_letters
    for each row execute function public.stamp_letter();

create or replace trigger protect_closed_vacancy_trigger
    before update on public.jobs
    for each row execute function public.protect_closed_vacancy();

drop policy "Contact Notes Update policy" on public.contact_notes;
create policy "Contact Notes Update policy" on public.contact_notes for update to authenticated
    using (public.is_admin() or sales_id = public.current_sales_id());
drop policy "Contact Notes Delete Policy" on public.contact_notes;
create policy "Contact Notes Delete Policy" on public.contact_notes for delete to authenticated
    using (public.is_admin() or sales_id = public.current_sales_id());
drop policy "Task Update Policy" on public.tasks;
create policy "Task Update Policy" on public.tasks for update to authenticated
    using (public.is_admin() or sales_id = public.current_sales_id());
drop policy "Task Delete Policy" on public.tasks;
create policy "Task Delete Policy" on public.tasks for delete to authenticated
    using (public.is_admin() or sales_id = public.current_sales_id());
drop policy "Enable insert for authenticated users only" on public.jobs;
create policy "Enable insert for authenticated users only" on public.jobs for insert to authenticated
    with check (public.is_admin() or sales_id is null or sales_id = public.current_sales_id());
drop policy "Enable update for authenticated users only" on public.unit_contact_points;
create policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points for update to authenticated
    using (public.is_admin() or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> public.current_sales_id()
    ))
    with check (true);

drop policy "Enable delete for authenticated users only" on public.unit_contact_points;
create policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points for delete to authenticated
    using (public.is_admin() or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> public.current_sales_id()
    ));


-- Signed-out callers keep nothing but init_state; signed-in users only run what
-- the app needs (BR-L1, BR-L2, BS-F5, FS-F47)
revoke all on all tables in schema public from anon;
grant select on table public.init_state to anon;
revoke all on table public.api_keys from authenticated;
revoke all on all functions in schema public from public, anon;
revoke all on function
    public.cleanup_note_attachments(),
    public.enforce_author(),
    public.get_note_attachments_function_url(),
    public.handle_audit_log(),
    public.handle_audit_log_immutable(),
    public.handle_candidate_code(),
    public.handle_company_saved(),
    public.handle_contact_note_created_or_updated(),
    public.handle_new_user(),
    public.handle_tag_deleted(),
    public.handle_update_user(),
    public.lowercase_email_jsonb(),
    public.protect_closed_vacancy(),
    public.set_sales_id_default(),
    public.stamp_letter(),
    public.stamp_stage_change(),
    public.stamp_submission()
from authenticated;
grant execute on function
    public.can_work_application(bigint),
    public.can_work_vacancy(bigint),
    public.current_sales_id(),
    public.is_admin(),
    public.get_domain_favicon(text),
    public.candidate_check_char(text, bigint),
    public.issue_candidate_code(text),
    public.create_api_key(text),
    public.global_search(text, text[], integer),
    public.search_attachment_titles(jsonb[]),
    public.search_document(text[]),
    public.search_query(text),
    public.search_unaccent(text)
to authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon;
