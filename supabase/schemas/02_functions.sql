--
-- Functions
-- This file declares all PL/pgSQL functions in the public schema.
--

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

CREATE OR REPLACE FUNCTION "public"."get_domain_favicon"("domain_name" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare domain_status int8;
declare domain_host text;
declare favicon_url text;

begin
    if exists (select from favicons_excluded_domains as fav where fav.domain = domain_name) then
        return null;
    end if;

    domain_host = (regexp_matches(domain_name, '^(?:https?:\/\/)?(?:[^@\/\n]+@)?(?:www\.)?([^:\/?\n]+)', 'i'))[1];
    if domain_host is null then
        return null;
    end if;

    -- Try the favicon.ico of the domain first
    favicon_url = concat('https://', domain_host, '/favicon.ico');
    begin
        perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
        select status from extensions.http_get(favicon_url) into domain_status;

        if domain_status = 200 then
            return favicon_url;
        end if;
    exception
        when others then
            null;
    end;

    -- Fallback to favicon.show
    return concat('https://favicon.show/', domain_host);
end;
$$;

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

      RETURN 'http://host.docker.internal:54321/functions/v1/delete_note_attachments';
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

CREATE OR REPLACE FUNCTION "public"."handle_company_saved"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
declare company_logo text;

begin
    if new.logo is not null then
        return new;
    end if;

    company_logo = get_domain_favicon(new.website);
    if company_logo is null then
        return new;
    end if;

    new.logo = concat('{"src":"', company_logo, '","title":"Company favicon"}');
    return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_contact_note_created_or_updated"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.contacts set last_seen = new.date where contacts.id = new.contact_id and contacts.last_seen < new.date;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  sales_count int;
begin
  -- Only one of several simultaneous sign-ups can be the first user
  perform pg_advisory_xact_lock(hashtext('handle_new_user'));

  select count(id) into sales_count
  from public.sales;

  delete from public.user_invitations where user_id = new.id;
  if sales_count > 0 and not found and not new.is_sso_user then
    raise exception 'Sign up is not allowed';
  end if;

  -- A disabled person must not come back through single sign-on
  if new.is_sso_user and exists (
    select 1 from public.sales
    where disabled
      and (lower(email) = lower(new.email) or secondary_emails ? lower(new.email))
  ) then
    raise exception 'Sign up is not allowed';
  end if;

  insert into public.sales (first_name, last_name, email, user_id, administrator)
  values (
    coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data -> 'custom_claims' ->> 'first_name', 'Pending'),
    coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data -> 'custom_claims' ->> 'last_name', 'Pending'),
    new.email,
    new.id,
    case when sales_count > 0 then FALSE else TRUE end
  );
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_tag_deleted"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  update public.contacts set tags = array_remove(tags, old.id) where tags @> array[old.id];
  return old;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_update_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.sales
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
    select 1 from public.sales where user_id = auth.uid() and not disabled
  );
$$;

CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  return exists (
    select 1 from public.sales where user_id = auth.uid() and administrator = true and not disabled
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
        jsonb_set(elem, '{email}', to_jsonb(LOWER(elem->>'email')))
      )
      FROM jsonb_array_elements(NEW.email_jsonb) AS elem
    ), '[]'::jsonb);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."set_sales_id_default"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.sales_id IS NULL THEN
    SELECT id INTO NEW.sales_id FROM sales WHERE user_id = auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."current_sales_id"() RETURNS bigint
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select id from public.sales where user_id = auth.uid() and not disabled;
$$;

CREATE OR REPLACE FUNCTION "public"."candidate_check_char"("prefix" "text", "serial" bigint) RETURNS "text"
    LANGUAGE "plpgsql" IMMUTABLE
    SET "search_path" TO ''
    AS $$
declare
  digits constant text := lpad(serial::text, 6, '0');
  letters constant text := 'ABCDEFGHJKLMNPRSTUVWXYZ';
  total integer := 0;
  digit integer;
begin
  if prefix = 'UA' then
    -- Luhn: double every second digit from the right of the six-digit payload
    for i in 1..6 loop
      digit := substr(digits, 7 - i, 1)::integer;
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
  -- FN: positional weights 1..6 modulo 23, mapped onto a 23-letter alphabet
  for i in 1..6 loop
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
begin
  if is_ukrainian then
    serial := nextval('public.candidate_ua_seq');
  else
    serial := nextval('public.candidate_fn_seq');
  end if;
  return prefix || '-' || lpad(serial::text, 6, '0') || '-' || public.candidate_check_char(prefix, serial);
end;
$$;

CREATE OR REPLACE FUNCTION "public"."handle_candidate_code"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if tg_op = 'UPDATE' and old.candidate_code is not null then
    -- The ID is permanent: it never changes, even when citizenship does
    new.candidate_code := old.candidate_code;
  elsif new.contact_type = 'candidate' and new.candidate_code is null then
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

CREATE OR REPLACE FUNCTION "public"."handle_audit_log_immutable"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

CREATE OR REPLACE FUNCTION "public"."can_work_vacancy"("vacancy_id" bigint) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select public.is_admin() or exists (
    select 1 from public.jobs j
    where j.id = vacancy_id and j.sales_id = public.current_sales_id()
  );
$$;

CREATE OR REPLACE FUNCTION "public"."can_work_application"("application_id" bigint) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select exists (
    select 1 from public.applications a
    where a.id = application_id and public.can_work_vacancy(a.job_id)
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
