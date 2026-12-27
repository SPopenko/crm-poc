-- Rename the template's entities to the recruiting domain:
--   companies -> units, contacts -> candidates, contact_notes -> candidate_notes,
--   sales -> staff, jobs -> vacancies (and the matching *_id columns).
-- Hand-written: the generated diff would drop and re-create the tables and lose
-- their rows. Everything here renames in place.

-- Views are re-created below under their new names
drop view public.jobs_summary;
drop view public.candidate_skills;
drop view public.pipeline_stage_counts;
drop view public.recommendation_letters_summary;
drop view public.interviews_summary;
drop view public.contacts_summary;
drop view public.companies_summary;
drop view public.submissions;
drop view public.applications_summary;
drop view public.activity_log;
drop view public.init_state;

-- Dead template columns
alter table public.contacts drop constraint contacts_contact_type_check;
alter table public.contacts drop column contact_type;
alter table public.companies drop column revenue;
alter table public.companies drop column tax_identifier;

-- Tables
alter table public.companies rename to units;
alter table public.contact_notes rename to candidate_notes;
alter table public.contacts rename to candidates;
alter table public.jobs rename to vacancies;
alter table public.sales rename to staff;

-- Columns
alter table public.applicant_source_archive rename column contact_id to candidate_id;
alter table public.application_stage_changes rename column sales_id to staff_id;
alter table public.applications rename column job_id to vacancy_id;
alter table public.applications rename column contact_id to candidate_id;
alter table public.applications rename column sales_id to staff_id;
alter table public.audit_log rename column sales_id to staff_id;
alter table public.candidate_id_aliases rename column contact_id to candidate_id;
alter table public.units rename column sales_id to staff_id;
alter table public.candidate_notes rename column contact_id to candidate_id;
alter table public.candidate_notes rename column sales_id to staff_id;
alter table public.candidates rename column company_id to unit_id;
alter table public.candidates rename column sales_id to staff_id;
alter table public.interviews rename column sales_id to staff_id;
alter table public.vacancies rename column company_id to unit_id;
alter table public.vacancies rename column sales_id to staff_id;
alter table public.recommendation_letters rename column contact_id to candidate_id;
alter table public.recommendation_letters rename column job_id to vacancy_id;
alter table public.tasks rename column contact_id to candidate_id;
alter table public.tasks rename column sales_id to staff_id;
alter table public.unit_contact_points rename column company_id to unit_id;

-- Constraints (a key constraint takes its index with it)
alter table public.applicant_source_archive rename constraint applicant_source_archive_contact_id_fkey to applicant_source_archive_candidate_id_fkey;
alter table public.applications rename constraint applications_contact_id_fkey to applications_candidate_id_fkey;
alter table public.applications rename constraint applications_job_id_contact_id_key to applications_vacancy_id_candidate_id_key;
alter table public.applications rename constraint applications_job_id_fkey to applications_vacancy_id_fkey;
alter table public.applications rename constraint applications_sales_id_fkey to applications_staff_id_fkey;
alter table public.application_stage_changes rename constraint application_stage_changes_sales_id_fkey to application_stage_changes_staff_id_fkey;
alter table public.candidate_id_aliases rename constraint candidate_id_aliases_contact_id_fkey to candidate_id_aliases_candidate_id_fkey;
alter table public.units rename constraint companies_dates_check to units_dates_check;
alter table public.units rename constraint companies_logo_check to units_logo_check;
alter table public.units rename constraint companies_pkey to units_pkey;
alter table public.units rename constraint companies_sales_id_fkey to units_staff_id_fkey;
alter table public.candidate_notes rename constraint "contactNotes_contact_id_fkey" to "candidateNotes_candidate_id_fkey";
alter table public.candidate_notes rename constraint "contactNotes_pkey" to "candidateNotes_pkey";
alter table public.candidate_notes rename constraint "contactNotes_sales_id_fkey" to "candidateNotes_staff_id_fkey";
alter table public.candidate_notes rename constraint contact_notes_application_id_fkey to candidate_notes_application_id_fkey;
alter table public.candidate_notes rename constraint contact_notes_attachments_check to candidate_notes_attachments_check;
alter table public.candidate_notes rename constraint contact_notes_dates_check to candidate_notes_dates_check;
alter table public.candidates rename constraint contacts_avatar_check to candidates_avatar_check;
alter table public.candidates rename constraint contacts_candidate_code_key to candidates_candidate_code_key;
alter table public.candidates rename constraint contacts_company_id_fkey to candidates_unit_id_fkey;
alter table public.candidates rename constraint contacts_consent_legal_basis_check to candidates_consent_legal_basis_check;
alter table public.candidates rename constraint contacts_dates_check to candidates_dates_check;
alter table public.candidates rename constraint contacts_email_jsonb_check to candidates_email_jsonb_check;
alter table public.candidates rename constraint contacts_phone_jsonb_check to candidates_phone_jsonb_check;
alter table public.candidates rename constraint contacts_pkey to candidates_pkey;
alter table public.candidates rename constraint contacts_sales_id_fkey to candidates_staff_id_fkey;
alter table public.candidates rename constraint contacts_skills_check to candidates_skills_check;
alter table public.interviews rename constraint interviews_sales_id_fkey to interviews_staff_id_fkey;
alter table public.vacancies rename constraint jobs_company_id_fkey to vacancies_unit_id_fkey;
alter table public.vacancies rename constraint jobs_dates_check to vacancies_dates_check;
alter table public.vacancies rename constraint jobs_decision_maker_id_fkey to vacancies_decision_maker_id_fkey;
alter table public.vacancies rename constraint jobs_employment_type_check to vacancies_employment_type_check;
alter table public.vacancies rename constraint jobs_pipeline_id_fkey to vacancies_pipeline_id_fkey;
alter table public.vacancies rename constraint jobs_pkey to vacancies_pkey;
alter table public.vacancies rename constraint jobs_sales_id_fkey to vacancies_staff_id_fkey;
alter table public.vacancies rename constraint jobs_skills_check to vacancies_skills_check;
alter table public.vacancies rename constraint jobs_status_check to vacancies_status_check;
alter table public.vacancies rename constraint jobs_workplace_check to vacancies_workplace_check;
alter table public.recommendation_letters rename constraint recommendation_letters_contact_id_fkey to recommendation_letters_candidate_id_fkey;
alter table public.recommendation_letters rename constraint recommendation_letters_job_id_fkey to recommendation_letters_vacancy_id_fkey;
alter table public.staff rename constraint sales_avatar_check to staff_avatar_check;
alter table public.staff rename constraint sales_pkey to staff_pkey;
alter table public.staff rename constraint sales_secondary_emails_is_array to staff_secondary_emails_is_array;
alter table public.staff rename constraint sales_user_id_fkey to staff_user_id_fkey;
alter table public.tasks rename constraint tasks_contact_id_fkey to tasks_candidate_id_fkey;
alter table public.unit_contact_points rename constraint unit_contact_points_company_id_fkey to unit_contact_points_unit_id_fkey;

-- Other indexes
alter index public.application_stage_changes_sales_id_idx rename to application_stage_changes_staff_id_idx;
alter index public.applications_contact_id_idx rename to applications_candidate_id_idx;
alter index public.applications_job_id_idx rename to applications_vacancy_id_idx;
alter index public.applications_sales_id_idx rename to applications_staff_id_idx;
alter index public.candidate_id_aliases_contact_id_idx rename to candidate_id_aliases_candidate_id_idx;
alter index public.companies_fts_idx rename to units_fts_idx;
alter index public.companies_sales_id_idx rename to units_staff_id_idx;
alter index public.contact_notes_application_id_idx rename to candidate_notes_application_id_idx;
alter index public.contact_notes_contact_id_idx rename to candidate_notes_candidate_id_idx;
alter index public.contact_notes_date_idx rename to candidate_notes_date_idx;
alter index public.contact_notes_fts_idx rename to candidate_notes_fts_idx;
alter index public.contact_notes_sales_id_idx rename to candidate_notes_staff_id_idx;
alter index public.contacts_company_id_idx rename to candidates_unit_id_idx;
alter index public.contacts_first_seen_idx rename to candidates_first_seen_idx;
alter index public.contacts_fts_idx rename to candidates_fts_idx;
alter index public.contacts_sales_id_idx rename to candidates_staff_id_idx;
alter index public.interviews_sales_id_idx rename to interviews_staff_id_idx;
alter index public.jobs_company_id_idx rename to vacancies_unit_id_idx;
alter index public.jobs_decision_maker_id_idx rename to vacancies_decision_maker_id_idx;
alter index public.jobs_fts_idx rename to vacancies_fts_idx;
alter index public.jobs_pipeline_id_idx rename to vacancies_pipeline_id_idx;
alter index public.jobs_sales_id_idx rename to vacancies_staff_id_idx;
alter index public.recommendation_letters_contact_id_idx rename to recommendation_letters_candidate_id_idx;
alter index public.recommendation_letters_job_id_idx rename to recommendation_letters_vacancy_id_idx;
alter index public.tasks_contact_id_idx rename to tasks_candidate_id_idx;
alter index public.unit_contact_points_company_id_idx rename to unit_contact_points_unit_id_idx;
alter index public.uq__sales__user_id rename to uq__staff__user_id;

-- Identity sequences
alter sequence public.companies_id_seq rename to units_id_seq;
alter sequence public."contactNotes_id_seq" rename to "candidateNotes_id_seq";
alter sequence public.contacts_id_seq rename to candidates_id_seq;
alter sequence public.jobs_id_seq rename to vacancies_id_seq;
alter sequence public.sales_id_seq rename to staff_id_seq;

-- Triggers
alter trigger set_applications_sales_id_trigger on public.applications rename to set_applications_staff_id_trigger;
alter trigger set_application_stage_changes_sales_id_trigger on public.application_stage_changes rename to set_application_stage_changes_staff_id_trigger;
alter trigger audit_companies_changes on public.units rename to audit_units_changes;
alter trigger company_saved on public.units rename to unit_saved;
alter trigger set_company_sales_id_trigger on public.units rename to set_unit_staff_id_trigger;
alter trigger on_contact_notes_attachments_updated_delete_note_attachments on public.candidate_notes rename to on_candidate_notes_attachments_updated_delete_note_attachments;
alter trigger on_contact_notes_deleted_delete_note_attachments on public.candidate_notes rename to on_candidate_notes_deleted_delete_note_attachments;
alter trigger on_public_contact_notes_created_or_updated on public.candidate_notes rename to on_public_candidate_notes_created_or_updated;
alter trigger set_contact_notes_sales_id_trigger on public.candidate_notes rename to set_candidate_notes_staff_id_trigger;
alter trigger "10_lowercase_contact_emails" on public.candidates rename to "10_lowercase_candidate_emails";
alter trigger audit_contacts_changes on public.candidates rename to audit_candidates_changes;
alter trigger on_contacts_deleted_delete_files on public.candidates rename to on_candidates_deleted_delete_files;
alter trigger on_contacts_files_updated_delete_files on public.candidates rename to on_candidates_files_updated_delete_files;
alter trigger set_contact_sales_id_trigger on public.candidates rename to set_candidate_staff_id_trigger;
alter trigger set_interviews_sales_id_trigger on public.interviews rename to set_interviews_staff_id_trigger;
alter trigger audit_jobs_changes on public.vacancies rename to audit_vacancies_changes;
alter trigger set_jobs_sales_id_trigger on public.vacancies rename to set_vacancies_staff_id_trigger;
alter trigger audit_sales_changes on public.staff rename to audit_staff_changes;
alter trigger set_task_sales_id_trigger on public.tasks rename to set_task_staff_id_trigger;

-- Policies
alter policy "Company delete: administrator" on public.units rename to "Unit delete: administrator";
alter policy "Contact Notes Delete Policy" on public.candidate_notes rename to "Candidate Notes Delete Policy";
alter policy "Contact Notes Update policy" on public.candidate_notes rename to "Candidate Notes Update policy";
alter policy "Contact delete: administrator" on public.candidates rename to "Candidate delete: administrator";

-- Functions: rename first, so that grants and triggers stay attached
alter function public.add_candidates_to_job(p_job_id bigint, p_contact_ids bigint[], p_source text) rename to add_candidates_to_vacancy;
alter function public.cleanup_contact_files() rename to cleanup_candidate_files;
alter function public.current_sales_id() rename to current_staff_id;
alter function public.handle_company_saved() rename to handle_unit_saved;
alter function public.handle_contact_note_created_or_updated() rename to handle_candidate_note_created_or_updated;
alter function public.set_sales_id_default() rename to set_staff_id_default;

-- Function bodies
CREATE OR REPLACE FUNCTION "public"."cleanup_candidate_files"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if old.resume is not null or old.avatar is not null then
    perform public.request_attachments_cleanup(jsonb_build_array(old.resume, old.avatar));
  end if;
  return coalesce(new, old);
end;
$$;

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

    new.logo = concat('{"src":"', unit_logo, '","title":"Company favicon"}');
    return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_candidate_note_created_or_updated"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.candidates set last_seen = new.date where candidates.id = new.candidate_id and candidates.last_seen < new.date;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  staff_count int;
begin
  -- Only one of several simultaneous sign-ups can be the first user
  perform pg_advisory_xact_lock(hashtext('handle_new_user'));

  select count(id) into staff_count
  from public.staff;

  delete from public.user_invitations where user_id = new.id;
  if staff_count > 0 and not found and not new.is_sso_user then
    raise exception 'Sign up is not allowed';
  end if;

  -- A disabled person must not come back through single sign-on
  if new.is_sso_user and exists (
    select 1 from public.staff
    where disabled
      and (lower(email) = lower(new.email) or secondary_emails ? lower(new.email))
  ) then
    raise exception 'Sign up is not allowed';
  end if;

  insert into public.staff (first_name, last_name, email, user_id, administrator)
  values (
    coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data -> 'custom_claims' ->> 'first_name', 'Pending'),
    coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data -> 'custom_claims' ->> 'last_name', 'Pending'),
    new.email,
    new.id,
    case when staff_count > 0 then FALSE else TRUE end
  );
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_tag_deleted"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  update public.candidates set tags = array_remove(tags, old.id) where tags @> array[old.id];
  return old;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_update_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.staff
  set
    first_name = coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data -> 'custom_claims' ->> 'first_name', 'Pending'),
    last_name = coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data -> 'custom_claims' ->> 'last_name', 'Pending'),
    email = new.email
  where user_id = new.id;

  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."is_active_user"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.staff where user_id = auth.uid() and not disabled
  );
$$;

CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  return exists (
    select 1 from public.staff where user_id = auth.uid() and administrator = true and not disabled
  );
end;
$$;

CREATE OR REPLACE FUNCTION "public"."set_staff_id_default"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.staff_id IS NULL THEN
    SELECT id INTO NEW.staff_id FROM staff WHERE user_id = auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."current_staff_id"() RETURNS bigint
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select id from public.staff where user_id = auth.uid() and not disabled;
$$;

CREATE OR REPLACE FUNCTION "public"."issue_candidate_code"("citizenship" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  is_ukrainian constant boolean :=
    citizenship is null or upper(trim(citizenship)) in ('', 'UA', 'UKR', 'UKRAINE', 'UKRAINIAN');
  prefix constant text := case when is_ukrainian then 'UA' else 'FN' end;
  serial bigint;
  code text;
begin
  loop
    if is_ukrainian then
      serial := nextval('public.candidate_ua_seq');
    else
      serial := nextval('public.candidate_fn_seq');
    end if;
    code := prefix || '-' || lpad(serial::text, greatest(6, length(serial::text)), '0')
      || '-' || public.candidate_check_char(prefix, serial);
    -- an ID taken by hand (seed, import of old records) or merged away is skipped
    exit when not exists (select 1 from public.candidates c where c.candidate_code = code)
      and not exists (select 1 from public.candidate_id_aliases a where a.alias_code = code);
  end loop;
  return code;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_candidate_code"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if tg_op = 'UPDATE' and old.candidate_code is not null then
    -- The ID is permanent: it never changes, even when citizenship does
    new.candidate_code := old.candidate_code;
    return new;
  end if;
  -- only the server's own writes (seed) may bring an ID with them
  if current_setting('role') in ('anon', 'authenticated') then
    new.candidate_code := null;
  end if;
  if new.candidate_code is null then
    new.candidate_code := public.issue_candidate_code(new.citizenship);
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_audit_log"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  entity_name constant text := tg_argv[0];
  -- Changes of these columns are not edits
  ignored constant text[] := array['fts', 'last_seen', 'candidate_code', 'updated_at', 'index'];
  -- Identity data and free text: the change is logged, the value is not
  masked constant text[] := array['document_number', 'date_of_birth', 'intake', 'resume_text', 'text', 'body'];
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  row_id bigint := (coalesce(new_row, old_row) ->> 'id')::bigint;
  snapshot jsonb;
  changed record;
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (entity, entity_id, action, staff_id)
    values (entity_name, row_id, 'create', public.current_staff_id());
    return new;
  end if;

  if tg_op = 'DELETE' then
    snapshot := case entity_name
      -- a deleted candidate or note keeps its references, not its content
      when 'candidate' then jsonb_build_object('id', old_row -> 'id', 'candidate_code', old_row -> 'candidate_code')
      when 'note' then jsonb_build_object('id', old_row -> 'id', 'candidate_id', old_row -> 'candidate_id', 'staff_id', old_row -> 'staff_id')
      -- an issued letter is an official document: kept whole (administrators only)
      when 'letter' then old_row
      else old_row - ignored - masked
    end;
    insert into public.audit_log (entity, entity_id, action, old_value, staff_id)
    values (entity_name, row_id, 'delete', snapshot, public.current_staff_id());
    return old;
  end if;

  for changed in
    select n.key as field, o.value as old_value, n.value as new_value
    from jsonb_each(new_row) n
      join jsonb_each(old_row) o on o.key = n.key
    where n.value is distinct from o.value
      and n.key <> all (ignored)
      -- an optional second argument limits the logged columns
      and (tg_nargs < 2 or n.key = any (string_to_array(tg_argv[1], ',')))
      and not (o.value = 'null'::jsonb and n.value = '[]'::jsonb)
  loop
    insert into public.audit_log (entity, entity_id, action, field, old_value, new_value, staff_id)
    values (
      entity_name, row_id,
      case when changed.field = 'staff_id' then 'assign' else 'update' end,
      changed.field,
      case when changed.field <> all (masked) then changed.old_value end,
      case when changed.field <> all (masked) then changed.new_value end,
      public.current_staff_id()
    );
  end loop;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."can_work_vacancy"("vacancy_id" bigint) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select public.is_admin() or exists (
    select 1 from public.vacancies j
    where j.id = vacancy_id and j.staff_id = public.current_staff_id()
  );
$$;

CREATE OR REPLACE FUNCTION "public"."can_work_application"("application_id" bigint) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.applications a
    where a.id = application_id and public.can_work_vacancy(a.vacancy_id)
  );
$$;

CREATE OR REPLACE FUNCTION "public"."enforce_author"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.staff_id := public.current_staff_id();
    else
      new.staff_id := old.staff_id;
    end if;
  elsif tg_op = 'INSERT' and new.staff_id is null then
    new.staff_id := public.current_staff_id();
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
    new.submitted_by := public.current_staff_id();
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
  select a.candidate_id, a.vacancy_id into new.candidate_id, new.vacancy_id
    from public.applications a where a.id = new.application_id;
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.issued_by := public.current_staff_id();
      new.prepared_by := (
        select s.first_name || ' ' || s.last_name from public.staff s where s.id = new.issued_by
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

create or replace function public.move_application(
    p_application_id bigint,
    p_stage_id bigint,
    p_index integer default 0,
    p_rejection_reason text default null,
    p_note text default null,
    p_note_type text default null
) returns public.applications
    language plpgsql
    set search_path to ''
    as $$
declare
  application public.applications;
  vacancy public.vacancies;
  stage public.pipeline_stages;
  moved public.applications;
begin
  select * into application from public.applications where id = p_application_id;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if not public.can_work_vacancy(application.vacancy_id) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  -- the vacancy is locked first, so it cannot close halfway through a move
  select * into vacancy from public.vacancies where id = application.vacancy_id for share;
  if vacancy.status is distinct from 'active' then
    raise exception 'The vacancy is closed' using errcode = '42501';
  end if;
  select * into application from public.applications where id = p_application_id for update;
  select * into stage from public.pipeline_stages where id = p_stage_id;
  if stage.pipeline_id is distinct from vacancy.pipeline_id then
    raise exception 'The target stage must belong to the same pipeline';
  end if;
  if stage.kind = 'declined' and coalesce(p_rejection_reason, '') = '' then
    raise exception 'A rejection reason is required';
  end if;

  update public.applications set
    stage_id = stage.id,
    stage_entered_at = now(),
    index = coalesce(p_index, 0),
    rejection_reason = case when stage.kind = 'declined' then p_rejection_reason end,
    rejected_at = case when stage.kind = 'declined' then now() end
  where id = application.id
  returning * into moved;

  insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, staff_id)
  values (application.id, application.stage_id, stage.id, stage.name, public.current_staff_id());

  if coalesce(p_note, '') <> '' then
    insert into public.candidate_notes (candidate_id, application_id, text, type, staff_id)
    values (application.candidate_id, application.id, p_note, coalesce(p_note_type, 'note'), public.current_staff_id());
  end if;
  return moved;
end;
$$;

drop function public.add_candidates_to_vacancy(p_job_id bigint, p_contact_ids bigint[], p_source text);
create or replace function public.add_candidates_to_vacancy(
    p_vacancy_id bigint,
    p_candidate_ids bigint[],
    p_source text default null
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  vacancy public.vacancies;
  entry public.pipeline_stages;
  application public.applications;
  picked_id bigint;
  added jsonb := '[]';
  skipped jsonb := '[]';
begin
  if not public.can_work_vacancy(p_vacancy_id) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  select * into vacancy from public.vacancies where id = p_vacancy_id for share;
  if vacancy.status is distinct from 'active' then
    raise exception 'The vacancy is closed' using errcode = '42501';
  end if;
  select * into entry from public.pipeline_stages s
    where s.pipeline_id = vacancy.pipeline_id
    order by (s.kind <> 'in_progress'), s.position
    limit 1;
  if not found then
    raise exception 'This pipeline has no stage to add candidates to';
  end if;

  for picked_id in
    select r.id from unnest(p_candidate_ids) with ordinality as r(id, position)
    group by r.id order by min(r.position)
  loop
    insert into public.applications (vacancy_id, candidate_id, stage_id, source, staff_id)
    values (
      vacancy.id, picked_id, entry.id,
      coalesce(p_source, (select c.source from public.candidates c where c.id = picked_id)),
      public.current_staff_id()
    )
    on conflict (vacancy_id, candidate_id) do nothing
    returning * into application;
    if not found then
      skipped := skipped || to_jsonb(picked_id);
      continue;
    end if;
    insert into public.application_stage_changes (application_id, to_stage_id, to_stage_name, staff_id)
    values (application.id, entry.id, entry.name, public.current_staff_id());
    added := added || to_jsonb(application);
  end loop;
  return jsonb_build_object('added', added, 'skippedCandidateIds', skipped);
end;
$$;

revoke all on function public.add_candidates_to_vacancy(bigint, bigint[], text) from public, anon;
grant execute on function public.add_candidates_to_vacancy(bigint, bigint[], text) to authenticated, service_role;
drop function public.close_vacancy(p_job_id bigint, p_status text, p_closure_reason text, p_decline_rest boolean, p_rejection_reason text);
create or replace function public.close_vacancy(
    p_vacancy_id bigint,
    p_status text default 'filled',
    p_closure_reason text default null,
    p_decline_rest boolean default true,
    p_rejection_reason text default 'position-filled'
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  vacancy public.vacancies;
  rejected public.pipeline_stages;
  application public.applications;
  rejected_count integer := 0;
begin
  if p_status not in ('filled', 'cancelled') then
    raise exception 'A vacancy is closed as filled or cancelled';
  end if;
  select * into vacancy from public.vacancies where id = p_vacancy_id;
  if not found then
    raise exception 'Vacancy not found' using errcode = 'P0002';
  end if;
  if vacancy.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;
  -- row level security hides another recruiter's vacancy from the lock
  select * into vacancy from public.vacancies where id = p_vacancy_id for update;
  if not found then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
  if vacancy.status <> 'active' then
    raise exception 'Only an active vacancy can be closed';
  end if;

  if p_decline_rest then
    select * into rejected from public.pipeline_stages s
      where s.pipeline_id = vacancy.pipeline_id and s.kind = 'declined'
      order by s.position limit 1;
    for application in
      select a.* from public.applications a
        join public.pipeline_stages s on s.id = a.stage_id
      where a.vacancy_id = vacancy.id and s.kind not in ('recommended', 'declined')
      order by a.id
    loop
      if not public.can_work_vacancy(vacancy.id) then
        raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
      end if;
      if rejected.id is null then
        raise exception 'This pipeline has no rejected stage';
      end if;
      update public.applications set
        stage_id = rejected.id,
        stage_entered_at = now(),
        index = 0,
        rejection_reason = p_rejection_reason,
        rejected_at = now()
      where id = application.id;
      insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, staff_id)
      values (application.id, application.stage_id, rejected.id, rejected.name, public.current_staff_id());
      rejected_count := rejected_count + 1;
    end loop;
  end if;

  update public.vacancies set
    status = p_status,
    closed_at = coalesce(closed_at, current_date),
    closure_reason = coalesce(p_closure_reason, closure_reason)
  where id = vacancy.id
  returning * into vacancy;
  return jsonb_build_object('vacancy', to_jsonb(vacancy), 'rejectedCount', rejected_count);
end;
$$;

revoke all on function public.close_vacancy(bigint, text, text, boolean, text) from public, anon;
grant execute on function public.close_vacancy(bigint, text, text, boolean, text) to authenticated, service_role;
create or replace function public.replace_pipeline_stage(
    p_stage_id bigint,
    p_target_stage_id bigint
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  stage public.pipeline_stages;
  target public.pipeline_stages;
  application public.applications;
  moved_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can replace a stage' using errcode = '42501';
  end if;
  select * into stage from public.pipeline_stages where id = p_stage_id for update;
  select * into target from public.pipeline_stages where id = p_target_stage_id for share;
  if stage.id is null or target.id is null then
    raise exception 'Stage not found' using errcode = 'P0002';
  end if;
  if stage.id = target.id or stage.pipeline_id <> target.pipeline_id then
    raise exception 'The target stage must belong to the same pipeline';
  end if;

  for application in
    select * from public.applications where stage_id = stage.id order by id for update
  loop
    update public.applications set
      stage_id = target.id,
      stage_entered_at = now(),
      index = 0,
      rejection_reason = case when target.kind = 'declined' then coalesce(application.rejection_reason, 'other') end,
      rejected_at = case when target.kind = 'declined' then now() end
    where id = application.id;
    insert into public.application_stage_changes (application_id, from_stage_id, to_stage_id, to_stage_name, staff_id)
    values (application.id, stage.id, target.id, target.name, public.current_staff_id());
    moved_count := moved_count + 1;
  end loop;

  delete from public.pipeline_stages where id = stage.id;
  return jsonb_build_object('movedCount', moved_count);
end;
$$;

create or replace function public.issue_recommendation_letter(
    p_application_id bigint,
    p_stage_id bigint,
    p_decision_date date,
    p_body text,
    p_comment text default null,
    p_unit_name text default null,
    p_signed_by text default null,
    p_letter_number text default null,
    p_number_format text default 'RL-[year]-[sequence]',
    p_close_vacancy boolean default false,
    p_decline_rest boolean default true,
    p_closure_reason text default null,
    p_rejection_reason text default 'position-filled'
) returns jsonb
    language plpgsql
    set search_path to ''
    as $$
declare
  application public.applications;
  letter public.recommendation_letters;
  number text := nullif(trim(p_letter_number), '');
begin
  if not exists (select 1 from public.pipeline_stages s where s.id = p_stage_id and s.kind = 'recommended') then
    raise exception 'A letter is issued for a move to Recommended';
  end if;
  select * into application from public.applications where id = p_application_id;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if p_close_vacancy then
    -- take the strongest lock first: two letters of one vacancy cannot deadlock
    perform 1 from public.vacancies where id = application.vacancy_id for update;
  end if;
  application := public.move_application(p_application_id, p_stage_id);

  if number is null then
    -- numbers are handed out one at a time until the transaction ends
    perform pg_advisory_xact_lock(hashtext('recommendation_letter_number'));
    number := public.next_letter_number(p_number_format, extract(year from p_decision_date)::integer);
  end if;
  insert into public.recommendation_letters (
    application_id, candidate_id, vacancy_id, letter_number, decision_date, comment,
    body, unit_name, signed_by, prepared_by, issued_by
  )
  values (
    application.id, application.candidate_id, application.vacancy_id, number, p_decision_date, p_comment,
    p_body, p_unit_name, p_signed_by,
    (select s.first_name || ' ' || s.last_name from public.staff s where s.id = public.current_staff_id()),
    public.current_staff_id()
  )
  returning * into letter;

  if p_close_vacancy then
    perform public.close_vacancy(application.vacancy_id, 'filled', p_closure_reason, p_decline_rest, p_rejection_reason);
  end if;
  return jsonb_build_object('letter', to_jsonb(letter));
end;
$$;

create or replace function public.reorder_applications(
    p_ids bigint[],
    p_indexes integer[]
) returns void
    language plpgsql
    set search_path to ''
    as $$
declare
  updated integer;
begin
  update public.applications a set index = u.position
  from unnest(p_ids, p_indexes) as u(id, position), public.vacancies j
  where a.id = u.id and j.id = a.vacancy_id and j.status = 'active';
  get diagnostics updated = row_count;
  if updated <> cardinality(p_ids) then
    raise exception 'Only the working recruiter or an administrator can do this' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.purge_expired_personal_data(p_dry_run boolean default true)
    returns jsonb
    language plpgsql
    security definer
    set search_path to ''
    as $$
declare
  cutoff constant timestamptz := now() - interval '12 months';
  identity constant text[] := array['document_number', 'date_of_birth'];
  expired bigint[];
  cleared bigint[];
  log_ids bigint[];
  letter_ids bigint[];
begin
  -- a connected application (its token carries client_id) may not erase data
  if not public.is_admin() or (auth.jwt() ->> 'client_id') is not null then
    raise exception 'Only an administrator can purge personal data' using errcode = '42501';
  end if;

  select coalesce(array_agg(ended.candidate_id), '{}') into expired
  from (
    select a.candidate_id
    from public.applications a
      join public.pipeline_stages s on s.id = a.stage_id
      join public.vacancies j on j.id = a.vacancy_id
    group by a.candidate_id
    having bool_and(s.kind in ('recommended', 'declined') or j.status <> 'active')
      and max(case when s.kind in ('recommended', 'declined') then a.stage_entered_at
                   else coalesce(j.closed_at::timestamptz, now()) end) < cutoff
  ) ended;

  select coalesce(array_agg(c.id), '{}') into cleared
  from public.candidates c
  where c.id = any (expired) and (c.document_number is not null or c.date_of_birth is not null);

  -- Log rows holding personal values, with the candidate who holds them now (a
  -- merged record's rows follow the surviving one). Without applications the
  -- age of the row counts.
  with found as (
    select l.id, l.entity, l.created_at,
      case when l.entity = 'letter' then (l.old_value ->> 'candidate_id')::bigint else l.entity_id end as candidate_id
    from public.audit_log l
    where (l.entity = 'letter' and l.action = 'delete' and l.old_value ? 'body')
      or (l.entity = 'candidate' and (
        (l.field = any (identity) and (l.old_value is not null or l.new_value is not null))
        or l.old_value ?| identity
        or l.new_value ?| identity))
  ), held as (
    select f.*, coalesce((
      select al.candidate_id
      from public.audit_log m
        join public.candidate_id_aliases al on al.alias_code = m.old_value #>> '{}'
      where m.entity = 'candidate' and m.field = 'merged_into' and m.entity_id = f.candidate_id
      limit 1
    ), f.candidate_id) as holder
    from found f
  ), due as (
    select h.id, h.entity, h.holder
    from held h
    where h.holder = any (expired)
      or (h.created_at < cutoff
        and not exists (select 1 from public.applications a where a.candidate_id = h.holder))
  )
  select
    coalesce(array_agg(d.id) filter (where d.entity = 'candidate'), '{}'),
    coalesce(array_agg(d.id) filter (where d.entity = 'letter'), '{}')
    into log_ids, letter_ids
  from due d;

  if not p_dry_run then
    update public.candidates set document_number = null, date_of_birth = null
    where id = any (cleared);

    perform set_config('app.retention_purge', 'on', true);
    update public.audit_log set
      old_value = case
        when field = any (identity) then null
        when jsonb_typeof(old_value) = 'object' then old_value - identity
        else old_value end,
      new_value = case
        when field = any (identity) then null
        when jsonb_typeof(new_value) = 'object' then new_value - identity
        else new_value end
    where id = any (log_ids);
    update public.audit_log set old_value = jsonb_build_object(
      'id', old_value -> 'id',
      'candidate_id', old_value -> 'candidate_id',
      'application_id', old_value -> 'application_id',
      'vacancy_id', old_value -> 'vacancy_id',
      'letter_number', old_value -> 'letter_number',
      'issued_at', old_value -> 'issued_at',
      'purged', true)
    where id = any (letter_ids);
    perform set_config('app.retention_purge', 'off', true);
  end if;

  return jsonb_build_object(
    'candidates', cardinality(cleared),
    'logEntries', cardinality(log_ids),
    'letters', cardinality(letter_ids));
end;
$$;

drop function public.global_search(query text, resources text[], max_results integer);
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
        (select 'units' as resource, c.id as record_id, c.name as title, c.sector as subtitle,
            null::bigint as candidate_id, null::bigint as vacancy_id, c.created_at as date,
            concat_ws(' · ', c.sector, c.description, c.website::text, c.phone_number, c.zipcode, c.city, c.state_abbr) as content,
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


-- Triggers whose arguments name an entity
drop trigger audit_candidates_changes on public.candidates;
create or replace trigger audit_candidates_changes
    after insert or update or delete on public.candidates
    for each row execute function public.handle_audit_log('candidate');
drop trigger audit_vacancies_changes on public.vacancies;
create or replace trigger audit_vacancies_changes
    after insert or update or delete on public.vacancies
    for each row execute function public.handle_audit_log('vacancy');
drop trigger audit_applications_changes on public.applications;
create or replace trigger audit_applications_changes
    after insert or update or delete on public.applications
    for each row execute function public.handle_audit_log('application');
drop trigger audit_interviews_changes on public.interviews;
create or replace trigger audit_interviews_changes
    after insert or update or delete on public.interviews
    for each row execute function public.handle_audit_log('interview');
drop trigger audit_letters_changes on public.recommendation_letters;
create or replace trigger audit_letters_changes
    after insert or update or delete on public.recommendation_letters
    for each row execute function public.handle_audit_log('letter');
drop trigger audit_notes_changes on public.candidate_notes;
create or replace trigger audit_notes_changes
    after insert or update or delete on public.candidate_notes
    for each row execute function public.handle_audit_log('note');
drop trigger audit_units_changes on public.units;
create or replace trigger audit_units_changes
    after insert or update or delete on public.units
    for each row execute function public.handle_audit_log('unit');
drop trigger audit_stage_changes_deletes on public.application_stage_changes;
create or replace trigger audit_stage_changes_deletes
    after delete on public.application_stage_changes
    for each row execute function public.handle_audit_log('stage_change');
drop trigger audit_staff_changes on public.staff;
create or replace trigger audit_staff_changes
    after update on public.staff
    for each row execute function public.handle_audit_log('recruiter', 'administrator,disabled,email');

-- Data that names an entity
alter table public.audit_log drop constraint audit_log_entity_check;
alter table public.audit_log disable trigger user;
update public.audit_log set
  entity = case entity when 'contact' then 'candidate' when 'job' then 'vacancy' else entity end,
  field = case field
    when 'sales_id' then 'staff_id' when 'company_id' then 'unit_id'
    when 'contact_id' then 'candidate_id' when 'job_id' then 'vacancy_id'
    -- the read policy hides merge snapshots by this name
    when 'merged_contact' then 'merged_candidate' else field end
where entity in ('contact', 'job')
  or field in ('sales_id', 'company_id', 'contact_id', 'job_id', 'merged_contact');
-- snapshots of deleted and merged records keep their columns under the new names
update public.audit_log set
  old_value = case when jsonb_typeof(old_value) = 'object' then (
    select coalesce(jsonb_object_agg(case key
      when 'sales_id' then 'staff_id' when 'company_id' then 'unit_id'
      when 'contact_id' then 'candidate_id' when 'job_id' then 'vacancy_id' else key end, value), '{}'::jsonb)
    from jsonb_each(old_value)) else old_value end,
  new_value = case when jsonb_typeof(new_value) = 'object' then (
    select coalesce(jsonb_object_agg(case key
      when 'sales_id' then 'staff_id' when 'company_id' then 'unit_id'
      when 'contact_id' then 'candidate_id' when 'job_id' then 'vacancy_id' else key end, value), '{}'::jsonb)
    from jsonb_each(new_value)) else new_value end
where old_value ?| array['sales_id', 'company_id', 'contact_id', 'job_id']
  or new_value ?| array['sales_id', 'company_id', 'contact_id', 'job_id'];
alter table public.audit_log enable trigger user;
alter table public.audit_log add constraint audit_log_entity_check check (entity in ('candidate', 'vacancy', 'application', 'interview', 'letter', 'note', 'unit', 'stage_change', 'recruiter'));

update public.configuration set config =
  (config - 'companySectors' - 'contactGender')
  || case when config ? 'companySectors' then jsonb_build_object('unitSectors', config -> 'companySectors') else '{}'::jsonb end
  || case when config ? 'contactGender' then jsonb_build_object('candidateGender', config -> 'contactGender') else '{}'::jsonb end
where config ?| array['companySectors', 'contactGender'];

-- A stored decline reason
update public.applications set rejection_reason = 'vacancy-cancelled' where rejection_reason = 'job-cancelled';
update public.configuration set config = jsonb_set(config, '{rejectionReasons}', (
    select coalesce(jsonb_agg(case when r ->> 'value' = 'job-cancelled'
      then jsonb_set(r, '{value}', '"vacancy-cancelled"') else r end), '[]'::jsonb)
    from jsonb_array_elements(config -> 'rejectionReasons') r))
where jsonb_typeof(config -> 'rejectionReasons') = 'array';

-- Policies to re-create
drop policy "Candidate Notes Update policy" on public.candidate_notes;
create policy "Candidate Notes Update policy" on public.candidate_notes for update to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
drop policy "Candidate Notes Delete Policy" on public.candidate_notes;
create policy "Candidate Notes Delete Policy" on public.candidate_notes for delete to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
drop policy "Task Update Policy" on public.tasks;
create policy "Task Update Policy" on public.tasks for update to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
drop policy "Task Delete Policy" on public.tasks;
create policy "Task Delete Policy" on public.tasks for delete to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
drop policy "Enable insert for authenticated users only" on public.vacancies;
create policy "Enable insert for authenticated users only" on public.vacancies for insert to authenticated
    with check ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()));
drop policy "Vacancy update: administrator or working recruiter" on public.vacancies;
create policy "Vacancy update: administrator or working recruiter" on public.vacancies for update to authenticated
    using ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()))
    with check ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()));
drop policy "Vacancy delete: administrator or working recruiter" on public.vacancies;
create policy "Vacancy delete: administrator or working recruiter" on public.vacancies for delete to authenticated
    using ((select public.is_admin()) or (
        staff_id = (select public.current_staff_id())
        and status = 'active'
        and not exists (select 1 from public.applications a where a.vacancy_id = vacancies.id)
    ));
drop policy "Application insert: administrator or working recruiter" on public.applications;
create policy "Application insert: administrator or working recruiter" on public.applications for insert to authenticated
    with check ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id())));
drop policy "Application update: administrator or working recruiter" on public.applications;
create policy "Application update: administrator or working recruiter" on public.applications for update to authenticated
    using ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id()))) with check ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id())));
drop policy "Application delete: administrator or working recruiter" on public.applications;
create policy "Application delete: administrator or working recruiter" on public.applications for delete to authenticated using ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id())));
drop policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes;
create policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Interview insert: administrator or working recruiter" on public.interviews;
create policy "Interview insert: administrator or working recruiter" on public.interviews for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Interview update: administrator or working recruiter" on public.interviews;
create policy "Interview update: administrator or working recruiter" on public.interviews for update to authenticated
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Interview delete: administrator or working recruiter" on public.interviews;
create policy "Interview delete: administrator or working recruiter" on public.interviews for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Letter insert: administrator or working recruiter" on public.recommendation_letters;
create policy "Letter insert: administrator or working recruiter" on public.recommendation_letters for insert to authenticated with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Letter update: administrator or working recruiter" on public.recommendation_letters;
create policy "Letter update: administrator or working recruiter" on public.recommendation_letters for update to authenticated
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Letter delete: administrator or working recruiter" on public.recommendation_letters;
create policy "Letter delete: administrator or working recruiter" on public.recommendation_letters for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id())));
drop policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points;
create policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points for update to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.vacancies j
        where j.decision_maker_id = unit_contact_points.id and j.staff_id <> (select public.current_staff_id())
    ))
    with check (true);
drop policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points;
create policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points for delete to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.vacancies j
        where j.decision_maker_id = unit_contact_points.id and j.staff_id <> (select public.current_staff_id())
    ));
drop policy "Enable read access for authenticated users" on public.audit_log;
create policy "Enable read access for authenticated users" on public.audit_log for select to authenticated
    using ((select public.is_admin()) or (
        entity in ('candidate', 'vacancy', 'application')
        and action in ('update', 'merge', 'assign')
        and coalesce(field, '') not in ('document_number', 'date_of_birth', 'intake', 'merged_candidate', 'merged_into')
    ));

-- global_search was re-created above: restore its grants
revoke execute on function public.global_search(text, text[], integer) from public, anon;
grant execute on function public.global_search(text, text[], integer) to authenticated, service_role;

-- Views
--
-- Views
-- This file declares all views in the public schema.
--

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
    co.unit_id,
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
    co.unit_id,
    cn.staff_id,
    null::json as unit,
    null::json as candidate,
    (to_jsonb(cn.*) - 'fts')::json as candidate_note
from public.candidate_notes cn
    left join public.candidates co on co.id = cn.candidate_id;

create or replace view public.units_summary with (security_invoker = on) as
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
    c.staff_id,
    c.context_links,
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
    co.has_newsletter,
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
    j.workplace,
    j.employment_type,
    j.salary_min,
    j.salary_max,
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
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    join public.pipeline_stages ps on ps.id = a.stage_id;

create or replace view public.submissions with (security_invoker = on) as
select
    a.id,
    a.vacancy_id,
    a.candidate_id,
    a.stage_id,
    a.submitted_at,
    a.submitted_by,
    a.rejection_reason,
    a.rejected_at,
    co.first_name,
    co.last_name,
    co.avatar,
    j.title as vacancy_title,
    j.unit_id,
    c.name as unit_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as submitted_by_name,
    ps.name as stage_name,
    ps.kind as stage_kind
from public.applications a
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    left join public.staff s on s.id = a.submitted_by
    join public.pipeline_stages ps on ps.id = a.stage_id
where a.submitted_at is not null;

create or replace view public.init_state with (security_invoker = off) as
select count(sub.id) as is_initialized
from (
    select staff.id from public.staff limit 1
) sub;

create or replace view public.interviews_summary with (security_invoker = on) as
select
    i.*,
    a.vacancy_id,
    a.candidate_id,
    j.staff_id as vacancy_staff_id,
    co.first_name,
    co.last_name,
    j.title as vacancy_title,
    c.name as unit_name
from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id;

create or replace view public.recommendation_letters_summary with (security_invoker = on) as
select
    l.id,
    l.application_id,
    l.issued_at,
    j.staff_id as vacancy_staff_id
from public.recommendation_letters l
    join public.applications a on a.id = l.application_id
    join public.vacancies j on j.id = a.vacancy_id;

-- Candidates per stage, counted in the database whatever the number of rows
create or replace view public.pipeline_stage_counts with (security_invoker = on) as
select a.stage_id as id, count(*) as nb
from public.applications a
group by a.stage_id;

-- Every skill of the talent pool, with the number of candidates who have it
create or replace view public.candidate_skills with (security_invoker = on) as
select s.skill as id, count(*) as nb,
    row_number() over (order by count(*) desc, s.skill) as rank
from public.candidates co
    cross join lateral unnest(co.skills) as s(skill)
where s.skill <> ''
group by s.skill;

-- View grants
grant all on table public.activity_log to authenticated;
grant all on table public.activity_log to service_role;
grant all on table public.units_summary to authenticated;
grant all on table public.units_summary to service_role;
grant all on table public.vacancies_summary to authenticated;
grant all on table public.vacancies_summary to service_role;
grant all on table public.applications_summary to authenticated;
grant all on table public.applications_summary to service_role;
grant all on table public.submissions to authenticated;
grant all on table public.submissions to service_role;
grant all on table public.interviews_summary to authenticated;
grant all on table public.interviews_summary to service_role;
grant all on table public.recommendation_letters_summary to authenticated;
grant all on table public.recommendation_letters_summary to service_role;
grant all on table public.candidates_summary to authenticated;
grant all on table public.candidates_summary to service_role;
grant select on table public.init_state to anon;
grant all on table public.init_state to authenticated;
grant all on table public.init_state to service_role;
revoke all on table public.pipeline_stage_counts from anon, authenticated;
grant select on table public.pipeline_stage_counts to authenticated;
grant all on table public.pipeline_stage_counts to service_role;
revoke all on table public.candidate_skills from anon, authenticated;
grant select on table public.candidate_skills to authenticated;
grant all on table public.candidate_skills to service_role;
