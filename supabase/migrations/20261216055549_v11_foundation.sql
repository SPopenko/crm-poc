SET check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.can_work_application(application_id bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.applications a
    where a.id = application_id and public.can_work_vacancy(a.job_id)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.can_work_vacancy(vacancy_id bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.is_admin() or exists (
    select 1 from public.jobs j
    where j.id = vacancy_id and j.sales_id = public.current_sales_id()
  );
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.candidate_check_char(prefix text, serial bigint)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.current_sales_id()
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select id from public.sales where user_id = auth.uid();
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.handle_audit_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  entity_name constant text := tg_argv[0];
  changed record;
begin
  for changed in
    select n.key as field, o.value as old_value, n.value as new_value
    from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o on o.key = n.key
    where n.value is distinct from o.value
      and n.key not in ('fts', 'last_seen', 'candidate_code')
      and not (o.value = 'null'::jsonb and n.value = '[]'::jsonb)
  loop
    insert into public.audit_log (entity, entity_id, action, field, old_value, new_value, sales_id)
    values (
      entity_name, new.id,
      case when changed.field = 'sales_id' then 'assign' else 'update' end,
      changed.field, changed.old_value, changed.new_value, public.current_sales_id()
    );
  end loop;
  return new;
end;
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.handle_audit_log_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'audit_log is append-only';
end;
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.handle_candidate_code()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'UPDATE' and old.candidate_code is not null then
    -- The ID is permanent: it never changes, even when citizenship does
    new.candidate_code := old.candidate_code;
  elsif new.contact_type = 'candidate' and new.candidate_code is null then
    new.candidate_code := public.issue_candidate_code(new.citizenship);
  end if;
  return new;
end;
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.issue_candidate_code(citizenship text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.merge_contacts(loser_id bigint, winner_id bigint)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  winner_contact contacts%ROWTYPE;
  loser_contact contacts%ROWTYPE;
  merged_emails jsonb;
  merged_phones jsonb;
  merged_tags bigint[];
  winner_emails jsonb;
  loser_emails jsonb;
  winner_phones jsonb;
  loser_phones jsonb;
  email_map jsonb;
  phone_map jsonb;
BEGIN
  -- Fetch both contacts
  SELECT * INTO winner_contact FROM contacts WHERE id = winner_id;
  SELECT * INTO loser_contact FROM contacts WHERE id = loser_id;

  IF winner_contact IS NULL OR loser_contact IS NULL THEN
    RAISE EXCEPTION 'Contact not found';
  END IF;

  -- 1. Reassign tasks from loser to winner
  UPDATE tasks SET contact_id = winner_id WHERE contact_id = loser_id;

  -- 2. Reassign contact notes from loser to winner
  UPDATE contact_notes SET contact_id = winner_id WHERE contact_id = loser_id;

  -- 3. Move applications from loser to winner, skipping jobs the winner is already in
  UPDATE applications SET contact_id = winner_id
  WHERE contact_id = loser_id
    AND job_id NOT IN (SELECT job_id FROM applications WHERE contact_id = winner_id);
  UPDATE placements SET contact_id = winner_id WHERE contact_id = loser_id;
  UPDATE jobs SET hiring_manager_id = winner_id WHERE hiring_manager_id = loser_id;

  -- 4. Merge contact data

  -- Get email arrays
  winner_emails := COALESCE(winner_contact.email_jsonb, '[]'::jsonb);
  loser_emails := COALESCE(loser_contact.email_jsonb, '[]'::jsonb);

  -- Merge emails with deduplication by email address
  -- Build a map of email -> email object, then convert back to array
  email_map := '{}'::jsonb;

  -- Add winner emails to map
  IF jsonb_array_length(winner_emails) > 0 THEN
    FOR i IN 0..jsonb_array_length(winner_emails)-1 LOOP
      email_map := email_map || jsonb_build_object(
        winner_emails->i->>'email',
        winner_emails->i
      );
    END LOOP;
  END IF;

  -- Add loser emails to map (won't overwrite existing keys)
  IF jsonb_array_length(loser_emails) > 0 THEN
    FOR i IN 0..jsonb_array_length(loser_emails)-1 LOOP
      IF NOT email_map ? (loser_emails->i->>'email') THEN
        email_map := email_map || jsonb_build_object(
          loser_emails->i->>'email',
          loser_emails->i
        );
      END IF;
    END LOOP;
  END IF;

  -- Convert map back to array
  merged_emails := (SELECT jsonb_agg(value) FROM jsonb_each(email_map));
  merged_emails := COALESCE(merged_emails, '[]'::jsonb);

  -- Get phone arrays
  winner_phones := COALESCE(winner_contact.phone_jsonb, '[]'::jsonb);
  loser_phones := COALESCE(loser_contact.phone_jsonb, '[]'::jsonb);

  -- Merge phones with deduplication by number
  phone_map := '{}'::jsonb;

  -- Add winner phones to map
  IF jsonb_array_length(winner_phones) > 0 THEN
    FOR i IN 0..jsonb_array_length(winner_phones)-1 LOOP
      phone_map := phone_map || jsonb_build_object(
        winner_phones->i->>'number',
        winner_phones->i
      );
    END LOOP;
  END IF;

  -- Add loser phones to map (won't overwrite existing keys)
  IF jsonb_array_length(loser_phones) > 0 THEN
    FOR i IN 0..jsonb_array_length(loser_phones)-1 LOOP
      IF NOT phone_map ? (loser_phones->i->>'number') THEN
        phone_map := phone_map || jsonb_build_object(
          loser_phones->i->>'number',
          loser_phones->i
        );
      END IF;
    END LOOP;
  END IF;

  -- Convert map back to array
  merged_phones := (SELECT jsonb_agg(value) FROM jsonb_each(phone_map));
  merged_phones := COALESCE(merged_phones, '[]'::jsonb);

  -- Merge tags (remove duplicates)
  merged_tags := ARRAY(
    SELECT DISTINCT unnest(
      COALESCE(winner_contact.tags, ARRAY[]::bigint[]) ||
      COALESCE(loser_contact.tags, ARRAY[]::bigint[])
    )
  );

  -- 5. Update winner with merged data
  UPDATE contacts SET
    avatar = COALESCE(winner_contact.avatar, loser_contact.avatar),
    gender = COALESCE(winner_contact.gender, loser_contact.gender),
    first_name = COALESCE(winner_contact.first_name, loser_contact.first_name),
    last_name = COALESCE(winner_contact.last_name, loser_contact.last_name),
    title = COALESCE(winner_contact.title, loser_contact.title),
    company_id = COALESCE(winner_contact.company_id, loser_contact.company_id),
    email_jsonb = merged_emails,
    phone_jsonb = merged_phones,
    linkedin_url = COALESCE(winner_contact.linkedin_url, loser_contact.linkedin_url),
    background = COALESCE(winner_contact.background, loser_contact.background),
    has_newsletter = COALESCE(winner_contact.has_newsletter, loser_contact.has_newsletter),
    first_seen = LEAST(COALESCE(winner_contact.first_seen, loser_contact.first_seen), COALESCE(loser_contact.first_seen, winner_contact.first_seen)),
    last_seen = GREATEST(COALESCE(winner_contact.last_seen, loser_contact.last_seen), COALESCE(loser_contact.last_seen, winner_contact.last_seen)),
    sales_id = COALESCE(winner_contact.sales_id, loser_contact.sales_id),
    date_of_birth = COALESCE(winner_contact.date_of_birth, loser_contact.date_of_birth),
    citizenship = COALESCE(winner_contact.citizenship, loser_contact.citizenship),
    civilian_job = COALESCE(winner_contact.civilian_job, loser_contact.civilian_job),
    city = COALESCE(winner_contact.city, loser_contact.city),
    document_type = COALESCE(winner_contact.document_type, loser_contact.document_type),
    document_number = COALESCE(winner_contact.document_number, loser_contact.document_number),
    consent_source = COALESCE(winner_contact.consent_source, loser_contact.consent_source),
    tags = merged_tags
  WHERE id = winner_id;

  -- 6. Keep the loser's permanent candidate ID as an alias of the winner
  UPDATE candidate_id_aliases SET contact_id = winner_id WHERE contact_id = loser_id;
  IF loser_contact.candidate_code IS NOT NULL THEN
    INSERT INTO candidate_id_aliases (alias_code, contact_id)
    VALUES (loser_contact.candidate_code, winner_id)
    ON CONFLICT (alias_code) DO UPDATE SET contact_id = EXCLUDED.contact_id;
  END IF;

  -- 7. Log the merge
  INSERT INTO audit_log (entity, entity_id, action, field, old_value, new_value, sales_id)
  VALUES (
    'contact', winner_id, 'merge', 'merged_contact',
    to_jsonb(loser_contact.candidate_code), to_jsonb(winner_contact.candidate_code),
    (SELECT id FROM sales WHERE user_id = auth.uid())
  );

  -- 8. Delete loser contact
  DELETE FROM contacts WHERE id = loser_id;

  RETURN winner_id;
END;
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: This sequence has no owner, so it cannot be tracked. It may be in use by a table or function.
CREATE SEQUENCE "public"."candidate_fn_seq"
	AS bigint
	INCREMENT BY 1
	MINVALUE 1 MAXVALUE 9223372036854775807
	START WITH 1 CACHE 1 NO CYCLE
;

-- HAS_UNTRACKABLE_DEPENDENCIES: This sequence has no owner, so it cannot be tracked. It may be in use by a table or function.
CREATE SEQUENCE "public"."candidate_ua_seq"
	AS bigint
	INCREMENT BY 1
	MINVALUE 1 MAXVALUE 9223372036854775807
	START WITH 1 CACHE 1 NO CYCLE
;

CREATE TABLE "public"."audit_log" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"entity" text COLLATE "pg_catalog"."default" NOT NULL,
	"entity_id" bigint,
	"action" text COLLATE "pg_catalog"."default" DEFAULT 'update'::text NOT NULL,
	"field" text COLLATE "pg_catalog"."default",
	"old_value" jsonb,
	"new_value" jsonb,
	"sales_id" bigint
);

ALTER TABLE "public"."audit_log" ADD CONSTRAINT "audit_log_action_check" CHECK((action = ANY (ARRAY['update'::text, 'merge'::text, 'assign'::text])));

ALTER TABLE "public"."audit_log" ADD CONSTRAINT "audit_log_entity_check" CHECK((entity = ANY (ARRAY['contact'::text, 'job'::text, 'application'::text])));

CREATE POLICY "Enable read access for authenticated users" ON "public"."audit_log"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

ALTER TABLE "public"."audit_log" ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON "public"."audit_log" TO "authenticated";

GRANT INSERT ON "public"."audit_log" TO "service_role";

GRANT REFERENCES ON "public"."audit_log" TO "service_role";

GRANT SELECT ON "public"."audit_log" TO "service_role";

GRANT TRIGGER ON "public"."audit_log" TO "service_role";

GRANT TRUNCATE ON "public"."audit_log" TO "service_role";

CREATE UNIQUE INDEX audit_log_pkey ON public.audit_log USING btree (id);

ALTER TABLE "public"."audit_log" ADD CONSTRAINT "audit_log_pkey" PRIMARY KEY USING INDEX "audit_log_pkey";

CREATE INDEX audit_log_entity_idx ON public.audit_log USING btree (entity, entity_id, created_at DESC);

CREATE TRIGGER audit_log_no_update_or_delete BEFORE DELETE OR UPDATE ON public.audit_log FOR EACH ROW EXECUTE FUNCTION handle_audit_log_immutable();

CREATE TABLE "public"."candidate_id_aliases" (
	"alias_code" text COLLATE "pg_catalog"."default" NOT NULL,
	"contact_id" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE POLICY "Enable read access for authenticated users" ON "public"."candidate_id_aliases"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

ALTER TABLE "public"."candidate_id_aliases" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."candidate_id_aliases" TO "anon";

GRANT INSERT ON "public"."candidate_id_aliases" TO "anon";

GRANT REFERENCES ON "public"."candidate_id_aliases" TO "anon";

GRANT SELECT ON "public"."candidate_id_aliases" TO "anon";

GRANT TRIGGER ON "public"."candidate_id_aliases" TO "anon";

GRANT TRUNCATE ON "public"."candidate_id_aliases" TO "anon";

GRANT UPDATE ON "public"."candidate_id_aliases" TO "anon";

GRANT DELETE ON "public"."candidate_id_aliases" TO "authenticated";

GRANT INSERT ON "public"."candidate_id_aliases" TO "authenticated";

GRANT REFERENCES ON "public"."candidate_id_aliases" TO "authenticated";

GRANT SELECT ON "public"."candidate_id_aliases" TO "authenticated";

GRANT TRIGGER ON "public"."candidate_id_aliases" TO "authenticated";

GRANT TRUNCATE ON "public"."candidate_id_aliases" TO "authenticated";

GRANT UPDATE ON "public"."candidate_id_aliases" TO "authenticated";

GRANT DELETE ON "public"."candidate_id_aliases" TO "service_role";

GRANT INSERT ON "public"."candidate_id_aliases" TO "service_role";

GRANT REFERENCES ON "public"."candidate_id_aliases" TO "service_role";

GRANT SELECT ON "public"."candidate_id_aliases" TO "service_role";

GRANT TRIGGER ON "public"."candidate_id_aliases" TO "service_role";

GRANT TRUNCATE ON "public"."candidate_id_aliases" TO "service_role";

GRANT UPDATE ON "public"."candidate_id_aliases" TO "service_role";

CREATE UNIQUE INDEX candidate_id_aliases_pkey ON public.candidate_id_aliases USING btree (alias_code);

ALTER TABLE "public"."candidate_id_aliases" ADD CONSTRAINT "candidate_id_aliases_pkey" PRIMARY KEY USING INDEX "candidate_id_aliases_pkey";

CREATE INDEX candidate_id_aliases_contact_id_idx ON public.candidate_id_aliases USING btree (contact_id);

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Interview delete: administrator or working recruiter" ON "public"."interviews"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (can_work_application(application_id));

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Interview insert: administrator or working recruiter" ON "public"."interviews"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (can_work_application(application_id));

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Interview update: administrator or working recruiter" ON "public"."interviews"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (can_work_application(application_id))
	WITH CHECK (can_work_application(application_id));

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable delete for authenticated users only" ON "public"."interviews";

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable insert for authenticated users only" ON "public"."interviews";

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable update for authenticated users only" ON "public"."interviews";

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable delete for authenticated users only" ON "public"."pipelines"
	USING (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable insert for authenticated users only" ON "public"."pipelines"
	WITH CHECK (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable update for authenticated users only" ON "public"."pipelines"
	USING (is_admin())
	WITH CHECK (is_admin());

CREATE TABLE "public"."unit_contact_points" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"company_id" bigint NOT NULL,
	"name" text COLLATE "pg_catalog"."default" NOT NULL,
	"role" text COLLATE "pg_catalog"."default",
	"phone" text COLLATE "pg_catalog"."default",
	"email" citext COLLATE "pg_catalog"."default"
);

CREATE POLICY "Enable delete for authenticated users only" ON "public"."unit_contact_points"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."unit_contact_points"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."unit_contact_points"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."unit_contact_points"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."unit_contact_points" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."unit_contact_points" TO "anon";

GRANT INSERT ON "public"."unit_contact_points" TO "anon";

GRANT REFERENCES ON "public"."unit_contact_points" TO "anon";

GRANT SELECT ON "public"."unit_contact_points" TO "anon";

GRANT TRIGGER ON "public"."unit_contact_points" TO "anon";

GRANT TRUNCATE ON "public"."unit_contact_points" TO "anon";

GRANT UPDATE ON "public"."unit_contact_points" TO "anon";

GRANT DELETE ON "public"."unit_contact_points" TO "authenticated";

GRANT INSERT ON "public"."unit_contact_points" TO "authenticated";

GRANT REFERENCES ON "public"."unit_contact_points" TO "authenticated";

GRANT SELECT ON "public"."unit_contact_points" TO "authenticated";

GRANT TRIGGER ON "public"."unit_contact_points" TO "authenticated";

GRANT TRUNCATE ON "public"."unit_contact_points" TO "authenticated";

GRANT UPDATE ON "public"."unit_contact_points" TO "authenticated";

GRANT DELETE ON "public"."unit_contact_points" TO "service_role";

GRANT INSERT ON "public"."unit_contact_points" TO "service_role";

GRANT REFERENCES ON "public"."unit_contact_points" TO "service_role";

GRANT SELECT ON "public"."unit_contact_points" TO "service_role";

GRANT TRIGGER ON "public"."unit_contact_points" TO "service_role";

GRANT TRUNCATE ON "public"."unit_contact_points" TO "service_role";

GRANT UPDATE ON "public"."unit_contact_points" TO "service_role";

CREATE UNIQUE INDEX unit_contact_points_pkey ON public.unit_contact_points USING btree (id);

ALTER TABLE "public"."unit_contact_points" ADD CONSTRAINT "unit_contact_points_pkey" PRIMARY KEY USING INDEX "unit_contact_points_pkey";

CREATE INDEX unit_contact_points_company_id_idx ON public.unit_contact_points USING btree (company_id);

DROP VIEW "public"."companies_summary";

DROP VIEW "public"."contacts_summary";

DROP VIEW "public"."jobs_summary";

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Application delete: administrator or working recruiter" ON "public"."applications"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (can_work_vacancy(job_id));

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Application update: administrator or working recruiter" ON "public"."applications"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (can_work_vacancy(job_id))
	WITH CHECK (can_work_vacancy(job_id));

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable delete for authenticated users only" ON "public"."applications";

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable update for authenticated users only" ON "public"."applications";

ALTER TABLE "public"."companies" ADD COLUMN "notes" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."companies" ADD COLUMN "region" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."companies" ADD COLUMN "unit_type" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."unit_contact_points" ADD CONSTRAINT "unit_contact_points_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."unit_contact_points" VALIDATE CONSTRAINT "unit_contact_points_company_id_fkey";

ALTER TABLE "public"."contacts" ADD COLUMN "candidate_code" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "citizenship" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "city" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "civilian_job" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "consent_source" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "date_of_birth" date;

ALTER TABLE "public"."contacts" ADD COLUMN "document_number" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "document_type" text COLLATE "pg_catalog"."default";

-- INDEX_BUILD: This might affect database performance. Concurrent index builds require a non-trivial amount of CPU, potentially affecting database performance. They also can take a while but do not lock out writes.
CREATE UNIQUE INDEX contacts_candidate_code_key ON public.contacts USING btree (candidate_code);

ALTER TABLE "public"."contacts" ADD CONSTRAINT "contacts_candidate_code_key" UNIQUE USING INDEX "contacts_candidate_code_key";

CREATE TRIGGER "05_candidate_code" BEFORE INSERT OR UPDATE ON public.contacts FOR EACH ROW EXECUTE FUNCTION handle_candidate_code();

CREATE TRIGGER audit_contacts_changes AFTER UPDATE ON public.contacts FOR EACH ROW EXECUTE FUNCTION handle_audit_log('contact');

ALTER TABLE "public"."candidate_id_aliases" ADD CONSTRAINT "candidate_id_aliases_contact_id_fkey" FOREIGN KEY (contact_id) REFERENCES contacts(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."candidate_id_aliases" VALIDATE CONSTRAINT "candidate_id_aliases_contact_id_fkey";

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable delete for authenticated users only" ON "public"."job_types"
	USING (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable insert for authenticated users only" ON "public"."job_types"
	WITH CHECK (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable update for authenticated users only" ON "public"."job_types"
	USING (is_admin())
	WITH CHECK (is_admin());

ALTER TABLE "public"."jobs" ADD COLUMN "closure_reason" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."jobs" ADD COLUMN "decision_maker_id" bigint;

ALTER TABLE "public"."jobs" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;

ALTER TABLE "public"."jobs" ADD COLUMN "position_code" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."jobs" ADD COLUMN "who_can_apply" text COLLATE "pg_catalog"."default";

-- AUTHZ_UPDATE: Adding a permissive policy could allow unauthorized access to data.
CREATE POLICY "Vacancy update: administrator or working recruiter" ON "public"."jobs"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING ((is_admin() OR (sales_id IS NULL) OR (sales_id = current_sales_id())))
	WITH CHECK ((is_admin() OR (sales_id IS NULL) OR (sales_id = current_sales_id())));

ALTER TABLE "public"."jobs" DROP CONSTRAINT "jobs_status_check";

-- v1.1 vacancy lifecycle: Active -> Filled or Cancelled (on hold is gone)
UPDATE "public"."jobs" SET "status" = 'active' WHERE "status" IN ('open', 'on_hold');

ALTER TABLE "public"."jobs" ALTER COLUMN "status" SET DEFAULT 'active'::text;

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_status_check" CHECK((status = ANY (ARRAY['active'::text, 'filled'::text, 'cancelled'::text]))) NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_status_check";

-- AUTHZ_UPDATE: Removing a permissive policy could cause queries to fail if not correctly configured.
DROP POLICY "Enable update for authenticated users only" ON "public"."jobs";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_decision_maker_id_fkey" FOREIGN KEY (decision_maker_id) REFERENCES unit_contact_points(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_decision_maker_id_fkey";

-- INDEX_BUILD: This might affect database performance. Concurrent index builds require a non-trivial amount of CPU, potentially affecting database performance. They also can take a while but do not lock out writes.
CREATE INDEX jobs_decision_maker_id_idx ON public.jobs USING btree (decision_maker_id);

CREATE VIEW "public"."companies_summary" WITH (security_invoker=on) AS
 SELECT c.id,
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
    c.sales_id,
    c.context_links,
    c.country,
    c.description,
    c.revenue,
    c.tax_identifier,
    c.logo,
    c.fee_percent,
    c.fee_type,
    c.retainer_amount,
    c.exclusive,
    c.guarantee_days,
    c.unit_type,
    c.region,
    c.notes,
    count(DISTINCT co.id) AS nb_contacts,
    count(DISTINCT j.id) FILTER (WHERE j.status = 'active'::text) AS nb_open_jobs,
    ( SELECT count(*) AS count
           FROM unit_contact_points cp
          WHERE cp.company_id = c.id) AS nb_contact_points
   FROM companies c
     LEFT JOIN contacts co ON c.id = co.company_id
     LEFT JOIN jobs j ON c.id = j.company_id
  GROUP BY c.id;;

CREATE TRIGGER audit_jobs_changes AFTER UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION handle_audit_log('job');

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable delete for authenticated users only" ON "public"."pipeline_stages"
	USING (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable insert for authenticated users only" ON "public"."pipeline_stages"
	WITH CHECK (is_admin());

-- AUTHZ_UPDATE: Altering a policy could cause queries to fail if not correctly configured or allow unauthorized access to data.
ALTER POLICY "Enable update for authenticated users only" ON "public"."pipeline_stages"
	USING (is_admin())
	WITH CHECK (is_admin());

ALTER TABLE "public"."pipeline_stages" DROP CONSTRAINT "pipeline_stages_kind_check";

ALTER TABLE "public"."pipeline_stages" ADD CONSTRAINT "pipeline_stages_kind_check" CHECK((kind = ANY (ARRAY['active'::text, 'submitted'::text, 'interview'::text, 'offer'::text, 'placed'::text, 'rejected'::text, 'in_progress'::text, 'recommended'::text, 'declined'::text]))) NOT VALID;

ALTER TABLE "public"."pipeline_stages" VALIDATE CONSTRAINT "pipeline_stages_kind_check";

CREATE VIEW "public"."contacts_summary" WITH (security_invoker=on) AS
 SELECT co.id,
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
    co.company_id,
    co.sales_id,
    co.linkedin_url,
    co.email_jsonb,
    co.phone_jsonb,
    co.contact_type,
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
    jsonb_path_query_array(co.email_jsonb, '$[*]."email"'::jsonpath)::text AS email_fts,
    jsonb_path_query_array(co.phone_jsonb, '$[*]."number"'::jsonpath)::text AS phone_fts,
    c.name AS company_name,
    count(DISTINCT t.id) FILTER (WHERE t.done_date IS NULL) AS nb_tasks,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.contact_id = co.id AND (ps.kind <> ALL (ARRAY['placed'::text, 'rejected'::text, 'recommended'::text, 'declined'::text]))) AS active_applications
   FROM contacts co
     LEFT JOIN tasks t ON co.id = t.contact_id
     LEFT JOIN companies c ON co.company_id = c.id
  GROUP BY co.id, c.name;;

CREATE VIEW "public"."jobs_summary" WITH (security_invoker=on) AS
 SELECT j.id,
    j.created_at,
    j.title,
    j.company_id,
    j.hiring_manager_id,
    j.job_type_id,
    j.pipeline_id,
    j.status,
    j.position_code,
    j.who_can_apply,
    j.decision_maker_id,
    j.closure_reason,
    j.is_public,
    j.location,
    j.workplace,
    j.employment_type,
    j.salary_min,
    j.salary_max,
    j.fee_percent,
    j.openings,
    j.skills,
    j.description,
    j.sales_id,
    j.opened_at,
    j.closed_at,
    c.name AS company_name,
    jt.name AS job_type_name,
    NULLIF(concat_ws(' '::text, s.first_name, s.last_name), ''::text) AS recruiter_name,
    NULLIF(concat_ws(' '::text, hm.first_name, hm.last_name), ''::text) AS hiring_manager_name,
    dm.name AS decision_maker_name,
    COALESCE(( SELECT jsonb_object_agg(counts.stage_id, counts.n) AS jsonb_object_agg
           FROM ( SELECT a.stage_id,
                    count(*) AS n
                   FROM applications a
                     JOIN pipeline_stages ps ON ps.id = a.stage_id
                  WHERE a.job_id = j.id AND (ps.kind <> ALL (ARRAY['rejected'::text, 'declined'::text]))
                  GROUP BY a.stage_id) counts), '{}'::jsonb) AS stage_counts,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.job_id = j.id AND (ps.kind <> ALL (ARRAY['placed'::text, 'rejected'::text, 'recommended'::text, 'declined'::text]))) AS active_count,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.job_id = j.id AND (ps.kind = ANY (ARRAY['placed'::text, 'recommended'::text]))) AS placed_count,
    COALESCE(j.closed_at, CURRENT_DATE) - j.opened_at AS days_open,
    COALESCE(j.fee_percent, c.fee_percent) AS effective_fee_percent
   FROM jobs j
     LEFT JOIN companies c ON c.id = j.company_id
     LEFT JOIN job_types jt ON jt.id = j.job_type_id
     LEFT JOIN sales s ON s.id = j.sales_id
     LEFT JOIN contacts hm ON hm.id = j.hiring_manager_id
     LEFT JOIN unit_contact_points dm ON dm.id = j.decision_maker_id;;

ALTER TABLE "public"."audit_log" ADD CONSTRAINT "audit_log_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."audit_log" VALIDATE CONSTRAINT "audit_log_sales_id_fkey";


--
-- v1.1 data migration
--

-- Units: client contacts become unit contact points; the vacancy's hiring manager becomes its decision-maker
ALTER TABLE "public"."unit_contact_points" ADD COLUMN "legacy_contact_id" bigint;

INSERT INTO "public"."unit_contact_points" ("company_id", "name", "role", "phone", "email", "legacy_contact_id")
SELECT
  c.company_id,
  COALESCE(NULLIF(concat_ws(' ', c.first_name, c.last_name), ''), 'Contact'),
  c.title,
  c.phone_jsonb -> 0 ->> 'number',
  NULLIF(c.email_jsonb -> 0 ->> 'email', '')::extensions.citext,
  c.id
FROM "public"."contacts" c
WHERE c.contact_type = 'client_contact' AND c.company_id IS NOT NULL
ORDER BY c.id;

ALTER TABLE "public"."jobs" DISABLE TRIGGER USER;

UPDATE "public"."jobs" j
SET "decision_maker_id" = cp.id
FROM "public"."unit_contact_points" cp
WHERE cp.legacy_contact_id = j.hiring_manager_id;

ALTER TABLE "public"."jobs" ENABLE TRIGGER USER;

ALTER TABLE "public"."unit_contact_points" DROP COLUMN "legacy_contact_id";

-- One global pipeline: Applied, Screening call, Documents check, Tests, Interview, Recommended, Declined
DO $$
DECLARE
  new_pipeline_id bigint;
  applied_id bigint;
  screening_id bigint;
  documents_id bigint;
  tests_id bigint;
  interview_id bigint;
  recommended_id bigint;
  declined_id bigint;
BEGIN
  UPDATE public.pipelines SET is_default = false, archived_at = COALESCE(archived_at, now());

  INSERT INTO public.pipelines (name, description, is_default)
  VALUES ('Recruitment pipeline', 'The single pipeline of every vacancy', true)
  RETURNING id INTO new_pipeline_id;

  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Applied', 'in_progress', 0) RETURNING id INTO applied_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Screening call', 'in_progress', 1) RETURNING id INTO screening_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Documents check', 'in_progress', 2) RETURNING id INTO documents_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Tests', 'in_progress', 3) RETURNING id INTO tests_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Interview', 'interview', 4) RETURNING id INTO interview_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Recommended', 'recommended', 5) RETURNING id INTO recommended_id;
  INSERT INTO public.pipeline_stages (pipeline_id, name, kind, position)
  VALUES (new_pipeline_id, 'Declined', 'declined', 6) RETURNING id INTO declined_id;

  -- Re-map existing applications by stage kind (the first old stage of a pipeline is Applied)
  UPDATE public.applications a
  SET stage_id = CASE
    WHEN old.kind = 'interview' THEN interview_id
    WHEN old.kind IN ('offer', 'placed') THEN recommended_id
    WHEN old.kind = 'rejected' THEN declined_id
    WHEN old.kind = 'submitted' THEN tests_id
    WHEN old.position = 0 THEN applied_id
    ELSE screening_id
  END
  FROM public.pipeline_stages old
  WHERE old.id = a.stage_id AND old.pipeline_id <> new_pipeline_id;

  ALTER TABLE public.jobs DISABLE TRIGGER USER;
  UPDATE public.jobs SET pipeline_id = new_pipeline_id;
  ALTER TABLE public.jobs ENABLE TRIGGER USER;
  UPDATE public.job_types SET pipeline_id = new_pipeline_id;
END
$$;

-- Candidates get their permanent ID, in creation order (user triggers are off so nothing else runs)
ALTER TABLE "public"."contacts" DISABLE TRIGGER USER;
DO $$
DECLARE
  candidate record;
BEGIN
  FOR candidate IN
    SELECT id, citizenship FROM public.contacts
    WHERE contact_type = 'candidate' AND candidate_code IS NULL
    ORDER BY id
  LOOP
    UPDATE public.contacts SET candidate_code = public.issue_candidate_code(candidate.citizenship)
    WHERE id = candidate.id;
  END LOOP;
END
$$;
ALTER TABLE "public"."contacts" ENABLE TRIGGER USER;

-- The audit log is append-only: nobody but the triggers writes it
REVOKE ALL ON TABLE "public"."audit_log" FROM "anon";
REVOKE ALL ON TABLE "public"."audit_log" FROM "authenticated";
GRANT SELECT ON TABLE "public"."audit_log" TO "authenticated";
