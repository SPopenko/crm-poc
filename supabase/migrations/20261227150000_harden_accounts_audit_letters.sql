-- Database rules for accounts, audit, letters and files

create table public.auth_email_change_approvals (
    user_id uuid primary key,
    new_email text not null,
    approved_by uuid not null,
    created_at timestamp with time zone not null default now()
);
alter table public.auth_email_change_approvals enable row level security;
revoke all on table public.auth_email_change_approvals from anon, authenticated;
grant all on table public.auth_email_change_approvals to service_role;

CREATE OR REPLACE FUNCTION public.guard_auth_email_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  approver uuid;
begin
  if new.is_sso_user then
    return new;
  end if;
  delete from public.auth_email_change_approvals a
  where a.user_id = new.id
    and a.new_email = lower(new.email)
    and a.created_at > now() - interval '5 minutes'
  returning a.approved_by into approver;
  if approver is null then
    raise exception 'Only an administrator can change a login email' using errcode = '42501';
  end if;
  -- the audit log records the administrator as the one who changed it
  perform set_config('request.jwt.claim.sub', approver::text, true);
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_audit_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  entity_name constant text := tg_argv[0];
  -- Changes of these columns are not edits
  ignored constant text[] := array['fts', 'last_seen', 'candidate_code', 'updated_at', 'index'];
  -- Identity data and free text: the change is logged, the value is not
  masked constant text[] := array['document_number', 'date_of_birth', 'intake', 'resume_text', 'text', 'body'];
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  row_id bigint := (coalesce(new_row, old_row) ->> 'id')::bigint;
  -- an account that disables itself is still the actor
  actor constant bigint := (select s.id from public.staff s where s.user_id = auth.uid());
  snapshot jsonb;
  changed record;
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (entity, entity_id, action, staff_id)
    values (entity_name, row_id, 'create', actor);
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
    values (entity_name, row_id, 'delete', snapshot, actor);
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
      actor
    );
  end loop;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.next_letter_number(p_format text, p_year integer)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  filled constant text := replace(p_format, '[year]', p_year::text);
  pattern constant text := '^' || replace(
    regexp_replace(filled, '([.*+?^${}()|\[\]\\])', '\\\1', 'g'),
    '\[sequence\]', '([0-9]+)'
  ) || '$';
  serial numeric := 0;
  number text;
  restarted boolean := false;
begin
  if position('[sequence]' in filled) = 0 then
    return filled;
  end if;
  select coalesce(max(found.value), 0) into serial
  from (
    select (regexp_match(l.letter_number, pattern))[1]::numeric as value
    from public.recommendation_letters l
  ) found
  -- a number typed far out of range does not move the sequence
  where found.value <= 999999999;
  loop
    serial := serial + 1;
    number := replace(filled, '[sequence]', lpad(serial::text, greatest(4, length(serial::text)), '0'));
    -- the table refuses such a number: a typed one has used up the top of the
    -- range, so the first free number is taken instead
    if not restarted and serial > 1 and (length(number) > 64 or number ~ '[0-9]{10}') then
      restarted := true;
      serial := 0;
      continue;
    end if;
    exit when not exists (select 1 from public.recommendation_letters l where l.letter_number = number);
  end loop;
  return number;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.request_attachments_cleanup(files jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Only changes made on behalf of a request (the API or the assistant
  -- connection, both set its claims) clean up files: direct SQL (merges,
  -- migrations, maintenance) leaves them in place
  if coalesce(current_setting('request.jwt.claims', true), '') = '' then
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
$function$
;

CREATE OR REPLACE FUNCTION public.set_staff_access(p_actor uuid, p_user_id uuid, p_administrator boolean DEFAULT NULL::boolean, p_disabled boolean DEFAULT NULL::boolean)
 RETURNS SETOF staff
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  return query
    update public.staff s set
      administrator = coalesce(p_administrator, s.administrator),
      disabled = coalesce(p_disabled, s.disabled)
    where s.user_id = p_user_id
    returning s.*;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.stamp_letter()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  -- a letter is always about the candidate and vacancy of its application
  select a.candidate_id, a.vacancy_id into new.candidate_id, new.vacancy_id
    from public.applications a where a.id = new.application_id;
  if not public.is_admin() then
    new.issued_by := public.current_staff_id();
    new.prepared_by := (
      select s.first_name || ' ' || s.last_name from public.staff s where s.id = new.issued_by
    );
    new.issued_at := now();
    new.created_at := now();
  end if;
  return new;
end;
$function$
;

CREATE TRIGGER guard_auth_email_change_trigger BEFORE UPDATE ON auth.users FOR EACH ROW WHEN ((((old.email)::text IS DISTINCT FROM (new.email)::text) OR (((COALESCE(new.email_change, ''::character varying))::text <> ''::text) AND ((new.email_change)::text IS DISTINCT FROM (old.email_change)::text)))) EXECUTE FUNCTION guard_auth_email_change();

ALTER POLICY "Stage change insert: administrator or working recruiter" ON "public"."application_stage_changes"
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Application delete: administrator or working recruiter" ON "public"."applications"
	USING ((( SELECT is_admin() AS is_admin) OR (vacancy_id IN ( SELECT j.id
   FROM vacancies j
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Application insert: administrator or working recruiter" ON "public"."applications"
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (vacancy_id IN ( SELECT j.id
   FROM vacancies j
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Application update: administrator or working recruiter" ON "public"."applications"
	USING ((( SELECT is_admin() AS is_admin) OR (vacancy_id IN ( SELECT j.id
   FROM vacancies j
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))))
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (vacancy_id IN ( SELECT j.id
   FROM vacancies j
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Enable read access for authenticated users" ON "public"."audit_log"
	USING ((( SELECT is_admin() AS is_admin) OR ((entity = ANY (ARRAY['candidate'::text, 'vacancy'::text, 'application'::text])) AND (action = ANY (ARRAY['update'::text, 'merge'::text, 'assign'::text])) AND (COALESCE(field, ''::text) <> ALL (ARRAY['document_number'::text, 'date_of_birth'::text, 'intake'::text, 'merged_candidate'::text, 'merged_into'::text])) AND ((entity <> 'candidate'::text) OR (EXISTS ( SELECT 1
   FROM candidates c
  WHERE (c.id = audit_log.entity_id)))))));

ALTER POLICY "Interview delete: administrator or working recruiter" ON "public"."interviews"
	USING ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Interview insert: administrator or working recruiter" ON "public"."interviews"
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Interview update: administrator or working recruiter" ON "public"."interviews"
	USING ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))))
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

DROP POLICY "Letter update: administrator or working recruiter" ON "public"."recommendation_letters";

ALTER POLICY "Letter delete: administrator or working recruiter" ON "public"."recommendation_letters"
	USING ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

ALTER POLICY "Letter insert: administrator or working recruiter" ON "public"."recommendation_letters"
	WITH CHECK ((( SELECT is_admin() AS is_admin) OR (application_id IN ( SELECT a.id
   FROM (applications a
     JOIN vacancies j ON ((j.id = a.vacancy_id)))
  WHERE ((j.staff_id = ( SELECT current_staff_id() AS current_staff_id)) AND (j.status = 'active'::text))))));

REVOKE REFERENCES ON "public"."recommendation_letters" FROM "authenticated";

REVOKE TRIGGER ON "public"."recommendation_letters" FROM "authenticated";

REVOKE TRUNCATE ON "public"."recommendation_letters" FROM "authenticated";

REVOKE UPDATE ON "public"."recommendation_letters" FROM "authenticated";

revoke all on function public.guard_auth_email_change() from public, anon, authenticated;
grant execute on function public.guard_auth_email_change() to service_role;
revoke all on function public.set_staff_access(uuid, uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.set_staff_access(uuid, uuid, boolean, boolean) to service_role;
