-- File storage, personal data and audit log rules
-- (doc/src/content/docs/developers/data-handling.mdx)

-- Storage: users no longer delete objects directly; limit size and types.
drop policy if exists "Attachments 1mt4rzk_3" on storage.objects;

update storage.buckets
set file_size_limit = 26214400,
    allowed_mime_types = array[
      'application/octet-stream', 'application/pdf', 'application/rtf', 'application/zip',
      'application/msword', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.oasis.opendocument.text', 'application/vnd.oasis.opendocument.spreadsheet',
      'application/vnd.oasis.opendocument.presentation',
      'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/heic', 'image/x-icon',
      'text/plain', 'text/csv', 'message/rfc822'
    ]
where id = 'attachments';

-- Attachment cleanup: authenticated by a secret instead of the user's token
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'note_attachments_secret'
)
where not exists (select 1 from vault.secrets where name = 'note_attachments_secret');

CREATE OR REPLACE FUNCTION "public"."request_attachments_cleanup"("files" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  -- Only changes made through the API by a signed-in request clean up files:
  -- direct SQL (merges, migrations, maintenance) leaves them in place
  if coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb) ->> 'authorization',
    ''
  ) = '' then
    return;
  end if;

  perform net.http_post(
    url := public.get_note_attachments_function_url(),
    body := jsonb_build_object('old_record', jsonb_build_object('attachments', files)),
    params := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-secret', (
        select s.decrypted_secret from vault.decrypted_secrets s
        where s.name = 'note_attachments_secret'
      )
    ),
    timeout_milliseconds := 10000
  );
end;
$$;

CREATE OR REPLACE FUNCTION "public"."cleanup_note_attachments"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  perform public.request_attachments_cleanup(to_jsonb(old.attachments));
  return coalesce(new, old);
end;
$$;

CREATE OR REPLACE FUNCTION "public"."cleanup_contact_files"() RETURNS "trigger"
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
    insert into public.audit_log (entity, entity_id, action, sales_id)
    values (entity_name, row_id, 'create', public.current_sales_id());
    return new;
  end if;

  if tg_op = 'DELETE' then
    snapshot := case entity_name
      -- a deleted candidate or note keeps its references, not its content
      when 'contact' then jsonb_build_object('id', old_row -> 'id', 'candidate_code', old_row -> 'candidate_code')
      when 'note' then jsonb_build_object('id', old_row -> 'id', 'contact_id', old_row -> 'contact_id', 'sales_id', old_row -> 'sales_id')
      -- an issued letter is an official document: kept whole (administrators only)
      when 'letter' then old_row
      else old_row - ignored - masked
    end;
    insert into public.audit_log (entity, entity_id, action, old_value, sales_id)
    values (entity_name, row_id, 'delete', snapshot, public.current_sales_id());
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
    insert into public.audit_log (entity, entity_id, action, field, old_value, new_value, sales_id)
    values (
      entity_name, row_id,
      case when changed.field = 'sales_id' then 'assign' else 'update' end,
      changed.field,
      case when changed.field <> all (masked) then changed.old_value end,
      case when changed.field <> all (masked) then changed.new_value end,
      public.current_sales_id()
    );
  end loop;
  return new;
end;
$$;

revoke all on function public.request_attachments_cleanup(jsonb) from public, anon, authenticated;
grant execute on function public.request_attachments_cleanup(jsonb) to service_role;
revoke all on function public.cleanup_contact_files() from public, anon, authenticated;
grant execute on function public.cleanup_contact_files() to service_role;

-- Cleanup the resume and picture of a candidate that is deleted or given new files
create or replace trigger on_contacts_files_updated_delete_files
    after update on public.contacts
    for each row
    when (old.resume is distinct from new.resume or old.avatar is distinct from new.avatar)
    execute function public.cleanup_contact_files();

create or replace trigger on_contacts_deleted_delete_files
    after delete on public.contacts
    for each row execute function public.cleanup_contact_files();

alter table public.audit_log drop constraint audit_log_entity_check;
alter table public.audit_log add constraint audit_log_entity_check
    check (entity in ('contact', 'job', 'application', 'interview', 'letter', 'note', 'unit', 'stage_change', 'recruiter'));
alter table public.audit_log drop constraint audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check
    check (action in ('update', 'merge', 'assign', 'create', 'delete'));

-- Append-only audit log: creations, field-level changes and deletions
create or replace trigger audit_contacts_changes
    after insert or update or delete on public.contacts
    for each row execute function public.handle_audit_log('contact');

create or replace trigger audit_jobs_changes
    after insert or update or delete on public.jobs
    for each row execute function public.handle_audit_log('job');

create or replace trigger audit_applications_changes
    after insert or update or delete on public.applications
    for each row execute function public.handle_audit_log('application');

create or replace trigger audit_interviews_changes
    after insert or update or delete on public.interviews
    for each row execute function public.handle_audit_log('interview');

create or replace trigger audit_letters_changes
    after insert or update or delete on public.recommendation_letters
    for each row execute function public.handle_audit_log('letter');

create or replace trigger audit_notes_changes
    after insert or update or delete on public.contact_notes
    for each row execute function public.handle_audit_log('note');

create or replace trigger audit_companies_changes
    after insert or update or delete on public.companies
    for each row execute function public.handle_audit_log('unit');

create or replace trigger audit_stage_changes_deletes
    after delete on public.application_stage_changes
    for each row execute function public.handle_audit_log('stage_change');

create or replace trigger audit_sales_changes
    after update on public.sales
    for each row execute function public.handle_audit_log('recruiter', 'administrator,disabled,email');

drop policy "Enable read access for authenticated users" on public.audit_log;
create policy "Enable read access for authenticated users" on public.audit_log for select to authenticated
    using (public.is_admin() or (
        entity in ('contact', 'job', 'application')
        and action in ('update', 'merge', 'assign')
        and coalesce(field, '') not in ('document_number', 'date_of_birth', 'intake', 'merged_contact', 'merged_into')
    ));

drop policy "Vacancy delete: administrator or working recruiter" on public.jobs;
create policy "Vacancy delete: administrator or working recruiter" on public.jobs for delete to authenticated
    using (public.is_admin() or (
        sales_id = public.current_sales_id()
        and status = 'active'
        and not exists (select 1 from public.applications a where a.job_id = jobs.id)
    ));

-- A deleted unit must not delete the candidates linked to it
alter table public.contacts drop constraint contacts_company_id_fkey;
alter table public.contacts add constraint contacts_company_id_fkey
    foreign key (company_id) references public.companies(id) on update cascade on delete set null;

-- Sender hashes move from the candidate record to a service-only table
create table public.applicant_source_archive (
    contact_id bigint primary key references public.contacts(id) on update cascade on delete cascade,
    ip_hash text not null
);
alter table public.applicant_source_archive enable row level security;
revoke all on table public.applicant_source_archive from anon, authenticated;
grant all on table public.applicant_source_archive to service_role;

insert into public.applicant_source_archive (contact_id, ip_hash)
select id, intake ->> 'ip_hash' from public.contacts where intake ->> 'ip_hash' is not null;

update public.contacts set intake = intake - 'ip_hash' where intake ? 'ip_hash';
