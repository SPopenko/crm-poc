--
-- Functions
-- This file declares all PL/pgSQL functions in the public schema.
--

CREATE OR REPLACE FUNCTION "public"."request_attachments_cleanup"("files" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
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

CREATE OR REPLACE FUNCTION "public"."get_note_attachments_function_url"() RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
    DECLARE
      issuer text;
      function_url text;
    BEGIN
      issuer := coalesce(
        nullif(current_setting('request.jwt.claim.iss', true), ''),
        (
          coalesce(
            nullif(current_setting('request.jwt.claims', true), ''),
            '{}'
          )::jsonb ->> 'iss'
        )
      );
      issuer := nullif(issuer, '');
      IF issuer IS NOT NULL THEN
        issuer := rtrim(issuer, '/');
        IF right(issuer, 8) = '/auth/v1' THEN
          function_url :=
            left(issuer, length(issuer) - 8) || '/functions/v1/delete_note_attachments';

          IF function_url LIKE 'http://127.0.0.1:%' THEN
            RETURN replace(
              function_url,
              'http://127.0.0.1:',
              'http://host.docker.internal:'
            );
          END IF;

          IF function_url LIKE 'http://localhost:%' THEN
            RETURN replace(
              function_url,
              'http://localhost:',
              'http://host.docker.internal:'
            );
          END IF;

          RETURN function_url;
        END IF;
      END IF;

      -- A service key's token does not name the project: use the address the
      -- deploy stored, and the local stack's when there is none
      RETURN coalesce(
        (
          SELECT rtrim(decrypted_secret, '/') || '/functions/v1/delete_note_attachments'
          FROM vault.decrypted_secrets
          WHERE name = 'project_url'
        ),
        'http://host.docker.internal:54321/functions/v1/delete_note_attachments'
      );
    END;
    $$;

CREATE OR REPLACE FUNCTION "public"."get_user_id_by_email"("email" "text") RETURNS TABLE("id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
BEGIN
  RETURN QUERY SELECT au.id FROM auth.users au WHERE au.email = $1;
END;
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

CREATE OR REPLACE FUNCTION "public"."create_api_key"("key_name" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  new_key text := 'vk_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can create an API key';
  end if;
  insert into public.api_keys (name, key_hash)
  values (key_name, encode(extensions.digest(new_key, 'sha256'), 'hex'));
  return new_key;
end;
$$;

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

CREATE OR REPLACE FUNCTION "public"."candidate_check_char"("prefix" "text", "serial" bigint) RETURNS "text"
    LANGUAGE "plpgsql" IMMUTABLE
    SET "search_path" TO ''
    AS $$
declare
  -- six digits at least; a longer serial is kept whole, never cut
  digits constant text := lpad(serial::text, greatest(6, length(serial::text)), '0');
  letters constant text := 'ABCDEFGHJKLMNPRSTUVWXYZ';
  total integer := 0;
  digit integer;
begin
  if prefix = 'UA' then
    -- Luhn: double every second digit from the right of the payload
    for i in 1..length(digits) loop
      digit := substr(digits, length(digits) + 1 - i, 1)::integer;
      if i % 2 = 1 then
        digit := digit * 2;
        if digit > 9 then
          digit := digit - 9;
        end if;
      end if;
      total := total + digit;
    end loop;
    return ((10 - total % 10) % 10)::text;
  end if;
  -- FN: positional weights 1..n modulo 23, mapped onto a 23-letter alphabet
  for i in 1..length(digits) loop
    total := total + substr(digits, i, 1)::integer * i;
  end loop;
  return substr(letters, total % 23 + 1, 1);
end;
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
$$;

CREATE OR REPLACE FUNCTION "public"."handle_audit_log_immutable"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  -- One exception: the retention purge blanks personal values. It never removes
  -- a row or changes who did what and when.
  if tg_op = 'UPDATE' and current_user = 'postgres'
      and current_setting('app.retention_purge', true) = 'on'
      and (to_jsonb(new) - 'old_value' - 'new_value') = (to_jsonb(old) - 'old_value' - 'new_value') then
    return new;
  end if;
  raise exception 'audit_log is append-only';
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

CREATE OR REPLACE FUNCTION "public"."claim_apply_slot"("p_source_hash" "text", "p_network_hash" "text", "p_vacancy_id" bigint, "p_max_per_source" integer, "p_max_per_network" integer, "p_max_per_vacancy" integer, "p_max_total" integer) RETURNS bigint
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
    slot bigint;
begin
    -- Count and insert as one step, so parallel requests cannot all pass
    perform pg_advisory_xact_lock(hashtext('apply_throttle'));

    delete from public.apply_throttle where received_at < now() - interval '1 hour';

    if (select count(*) from public.apply_throttle where source_hash = p_source_hash) >= p_max_per_source
        or (select count(*) from public.apply_throttle where network_hash = p_network_hash) >= p_max_per_network
        or (select count(*) from public.apply_throttle where vacancy_id = p_vacancy_id) >= p_max_per_vacancy
        or (select count(*) from public.apply_throttle) >= p_max_total then
        return null;
    end if;

    insert into public.apply_throttle (source_hash, network_hash, vacancy_id)
        values (p_source_hash, p_network_hash, p_vacancy_id)
        returning id into slot;
    return slot;
end;
$$;

-- A submission of the public application form, in one transaction: the
-- candidate, the application and its first history row. The vacancy stays
-- locked until commit, so it cannot close while the rows are written. Returns
-- null, and writes nothing, when the vacancy is not open to the public.
create or replace function public.submit_public_application(
    p_vacancy_id bigint,
    p_candidate jsonb
) returns bigint
    language plpgsql
    set search_path to ''
    as $$
declare
  vacancy public.vacancies;
  entry public.pipeline_stages;
  entered public.candidates;
  new_candidate_id bigint;
  new_application_id bigint;
begin
  select * into vacancy from public.vacancies v
    where v.id = p_vacancy_id and v.status = 'active' and v.is_public
    for share;
  if not found then
    return null;
  end if;
  -- the same entry stage as add_candidates_to_vacancy
  select * into entry from public.pipeline_stages s
    where s.pipeline_id = vacancy.pipeline_id
    order by (s.kind <> 'in_progress'), s.position
    limit 1;
  if not found then
    raise exception 'This pipeline has no stage to add candidates to';
  end if;

  entered := jsonb_populate_record(null::public.candidates, p_candidate);
  insert into public.candidates (
    first_name, last_name, title, date_of_birth, citizenship, document_type,
    document_number, phone_jsonb, email_jsonb, source, consent_source,
    consent_legal_basis, consent_date, first_seen, last_seen, intake
  )
  values (
    entered.first_name, entered.last_name, entered.title, entered.date_of_birth,
    entered.citizenship, entered.document_type, entered.document_number,
    entered.phone_jsonb, entered.email_jsonb, entered.source, entered.consent_source,
    entered.consent_legal_basis, entered.consent_date, entered.first_seen,
    entered.last_seen, entered.intake
  )
  returning id into new_candidate_id;

  insert into public.applications (vacancy_id, candidate_id, stage_id, source, staff_id)
  values (vacancy.id, new_candidate_id, entry.id, entered.source, vacancy.staff_id)
  returning id into new_application_id;

  insert into public.application_stage_changes (application_id, to_stage_id, to_stage_name)
  values (new_application_id, entry.id, entry.name);

  return new_application_id;
end;
$$;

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
    new.issued_by := public.current_staff_id();
    new.prepared_by := (
      select s.first_name || ' ' || s.last_name from public.staff s where s.id = new.issued_by
    );
    new.issued_at := now();
    new.created_at := now();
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

-- Record ids come from the database: a signed-in user neither picks one on
-- insert nor changes it afterwards
CREATE OR REPLACE FUNCTION "public"."assign_record_id"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if current_setting('role') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.id := nextval(pg_get_serial_sequence(format('%I.%I', tg_table_schema, tg_table_name), 'id'));
    elsif new.id is distinct from old.id then
      raise exception 'A record id cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Recruiting steps. Each runs as the caller (no SECURITY DEFINER), so row level
-- security and the stamping triggers apply, and is one transaction: it either
-- completes or changes nothing.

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
        raise exception 'This pipeline has no Declined stage';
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
    -- opened_at is the user's local date, which can be ahead of UTC
    closed_at = coalesce(closed_at, greatest(current_date, opened_at)),
    closure_reason = coalesce(p_closure_reason, closure_reason)
  where id = vacancy.id
  returning * into vacancy;
  return jsonb_build_object('vacancy', to_jsonb(vacancy), 'rejectedCount', rejected_count);
end;
$$;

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

-- The numbers of deleted letters, read from the audit log (administrators only):
-- this gives out the numbers and nothing else. A request without a user is the
-- server's own (anon cannot execute it).
create or replace function public.deleted_letter_numbers() returns setof text
    language sql stable security definer
    set search_path to ''
    as $$
  select a.old_value ->> 'letter_number'
  from public.audit_log a
  where a.entity = 'letter' and a.action = 'delete'
    and a.old_value ->> 'letter_number' is not null
    and (auth.uid() is null or public.is_active_user());
$$;

-- A letter number is never used again, not even after its letter is deleted.
-- Checked after the insert: a delete committed while the insert waited on the
-- unique index is then visible.
create or replace function public.check_letter_number_unused() returns trigger
    language plpgsql security definer
    set search_path to ''
    as $$
begin
  if exists (
    select 1 from public.audit_log a
    where a.entity = 'letter' and a.action = 'delete'
      and a.old_value ->> 'letter_number' = new.letter_number
  ) then
    -- the text of the unique constraint, which the app recognizes
    raise exception 'duplicate key value violates unique constraint "recommendation_letters_letter_number_key"'
      using errcode = '23505';
  end if;
  return new;
end;
$$;

-- One more than the highest sequence the year has used in the given format
create or replace function public.next_letter_number(
    p_format text,
    p_year integer
) returns text
    language plpgsql stable
    set search_path to ''
    as $$
declare
  filled text := replace(p_format, '[year]', p_year::text);
  pattern text;
  serial numeric := 0;
  number text;
  restarted boolean := false;
  deleted text[];
begin
  -- read once: the audit log holds every change in the CRM
  deleted := array(select public.deleted_letter_numbers());
  if position('[sequence]' in filled) = 0 then
    -- a format without a sequence gets one only once its number is used up
    if not (filled = any (deleted))
      and not exists (select 1 from public.recommendation_letters l where l.letter_number = filled) then
      return filled;
    end if;
    filled := filled || '-[sequence]';
  end if;
  pattern := '^' || replace(
    regexp_replace(filled, '([.*+?^${}()|\[\]\\])', '\\\1', 'g'),
    '\[sequence\]', '([0-9]+)'
  ) || '$';
  select coalesce(max(found.value), 0) into serial
  from (
    select (regexp_match(used.letter_number, pattern))[1]::numeric as value
    from (
      select l.letter_number from public.recommendation_letters l
      union all
      select unnest(deleted)
    ) used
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
    exit when not (number = any (deleted))
      and not exists (select 1 from public.recommendation_letters l where l.letter_number = number);
  end loop;
  return number;
end;
$$;

-- The letter, the move to Recommended and, when asked, the close of the vacancy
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

-- New positions of board cards, in one request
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

-- Retention (BR-M4): run by an administrator, never automatically. 12 months
-- after a candidate's last closed application, erases the identity document
-- number and birth date, those values in the audit log, and the text of the
-- candidate's deleted letters. With p_dry_run it only counts.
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

-- Login emails change only with an administrator's approval, recorded by the
-- users function. The auth server's own email change (PUT /user) has none.
-- Single sign-on accounts follow their identity provider.
create or replace function public.guard_auth_email_change() returns trigger
    language plpgsql
    security definer
    set search_path to ''
    as $$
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
$$;

-- Administrator and disabled flags, written by the users function on behalf of
-- the administrator it has verified, so the audit log names that person
create or replace function public.set_staff_access(
    p_actor uuid,
    p_user_id uuid,
    p_administrator boolean default null,
    p_disabled boolean default null
) returns setof public.staff
    language plpgsql
    set search_path to ''
    as $$
begin
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  return query
    update public.staff s set
      administrator = coalesce(p_administrator, s.administrator),
      disabled = coalesce(p_disabled, s.disabled)
    where s.user_id = p_user_id
    returning s.*;
end;
$$;

-- Cancelled interviews (docs/v1/design/flows.md §3). SECURITY DEFINER: row level
-- security would silently skip the interviews and tasks of other staff members.
CREATE OR REPLACE FUNCTION "public"."cancel_interviews_on_decline"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if exists (select 1 from public.pipeline_stages s where s.id = new.stage_id and s.kind = 'declined') then
    update public.interviews set status = 'cancelled'
      where application_id = new.id and status = 'scheduled' and scheduled_at > now();
  end if;
  return null;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."cancel_interviews_on_vacancy_close"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.interviews i set status = 'cancelled'
    from public.applications a
    where a.id = i.application_id and a.vacancy_id = new.id
      and i.status = 'scheduled' and i.scheduled_at > now();
  return null;
end;
$$;

-- The task of an interview follows it. An interview scheduled before tasks were
-- linked has its task matched by application and time.
CREATE OR REPLACE FUNCTION "public"."sync_interview_task"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.tasks t set
    due_date = case when new.scheduled_at <> old.scheduled_at then new.scheduled_at else t.due_date end,
    done_date = case when new.status = 'cancelled' and old.status <> 'cancelled' then now() else t.done_date end
  where t.done_date is null and (
    t.interview_id = old.id
    or (t.interview_id is null and t.application_id = old.application_id
      and t.type = 'interview' and t.due_date = old.scheduled_at
      and not exists (select 1 from public.tasks linked where linked.interview_id = old.id))
  );
  return null;
end;
$$;
