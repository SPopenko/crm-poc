-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
-- The return column deal_id became job_id: the signature change needs a drop.
DROP FUNCTION IF EXISTS public.global_search(text, text[], integer);

CREATE OR REPLACE FUNCTION public.global_search(query text, resources text[] DEFAULT NULL::text[], max_results integer DEFAULT 50)
 RETURNS TABLE(resource text, record_id bigint, title text, subtitle text, contact_id bigint, job_id bigint, date timestamp with time zone, content text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_column
declare
    tsq tsquery := public.search_query(query);
    row_limit constant integer := least(coalesce(max_results, 50), 200);
begin
    if tsq is null or row_limit < 1 then
        return;
    end if;

    return query
    select resource, record_id, title, subtitle, contact_id, job_id, date, content
    from (
        (select 'companies' as resource, c.id as record_id, c.name as title, c.sector as subtitle,
            null::bigint as contact_id, null::bigint as job_id, c.created_at as date,
            concat_ws(' · ', c.sector, c.description, c.website::text, c.phone_number, c.zipcode, c.city, c.state_abbr) as content,
            ts_rank(c.fts, tsq) as rank
        from public.companies c
        where (resources is null or 'companies' = any(resources)) and c.fts @@ tsq
        order by rank desc, c.created_at desc
        limit row_limit)
        union all
        (select 'contacts', co.id, concat_ws(' ', co.first_name, co.last_name),
            (select cc.name from public.companies cc where cc.id = co.company_id), co.id, null::bigint, co.first_seen,
            concat_ws(' · ', co.title, co.background,
                (select string_agg(e ->> 'email', ' ') from jsonb_array_elements(co.email_jsonb) e),
                (select string_agg(p ->> 'number', ' ') from jsonb_array_elements(co.phone_jsonb) p)),
            ts_rank(co.fts, tsq) as rank
        from public.contacts co
        where (resources is null or 'contacts' = any(resources)) and co.fts @@ tsq
        order by rank desc, co.first_seen desc nulls last
        limit row_limit)
        union all
        (select 'jobs', j.id, j.title,
            (select jc.name from public.companies jc where jc.id = j.company_id), null::bigint, j.id, j.created_at,
            concat_ws(' · ', variadic array[j.location, j.description] || j.skills),
            ts_rank(j.fts, tsq) as rank
        from public.jobs j
        where (resources is null or 'jobs' = any(resources)) and j.fts @@ tsq
        order by rank desc, j.created_at desc
        limit row_limit)
        union all
        (select 'tasks', t.id, left(t.text, 200),
            (select concat_ws(' ', tc.first_name, tc.last_name) from public.contacts tc where tc.id = t.contact_id),
            t.contact_id, null::bigint, t.created_at,
            concat_ws(' · ', t.text, t.type),
            0
        from public.tasks t
        where (resources is null or 'tasks' = any(resources)) and t.done_date is null and t.fts @@ tsq
        order by t.created_at desc
        limit row_limit)
        union all
        (select 'contact_notes', cn.id, left(cn.text, 200),
            (select concat_ws(' ', nc.first_name, nc.last_name) from public.contacts nc where nc.id = cn.contact_id),
            cn.contact_id, null::bigint, cn.date,
            concat_ws(' · ', cn.text, public.search_attachment_titles(cn.attachments)),
            0
        from public.contact_notes cn
        where (resources is null or 'contact_notes' = any(resources)) and cn.fts @@ tsq
        order by cn.date desc nulls last
        limit row_limit)
    ) results
    order by rank desc, date desc nulls last;
end
$function$
;

-- HAS_UNTRACKABLE_DEPENDENCIES: Dependencies, i.e. other functions used in the function body, of non-sql functions cannot be tracked. As a result, we cannot guarantee that function dependencies are ordered properly relative to this statement. For adds, this means you need to ensure that all functions this function depends on are created/altered before this statement.
CREATE OR REPLACE FUNCTION public.merge_contacts(loser_id bigint, winner_id bigint)
 RETURNS bigint
 LANGUAGE plpgsql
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
    tags = merged_tags
  WHERE id = winner_id;

  -- 6. Delete loser contact
  DELETE FROM contacts WHERE id = loser_id;

  RETURN winner_id;
END;
$function$
;

CREATE TABLE "public"."application_stage_changes" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"application_id" bigint NOT NULL,
	"from_stage_id" bigint,
	"to_stage_id" bigint,
	"to_stage_name" text COLLATE "pg_catalog"."default" NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sales_id" bigint
);

CREATE POLICY "Enable delete for authenticated users only" ON "public"."application_stage_changes"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."application_stage_changes"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."application_stage_changes"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."application_stage_changes"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."application_stage_changes" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."application_stage_changes" TO "anon";

GRANT INSERT ON "public"."application_stage_changes" TO "anon";

GRANT REFERENCES ON "public"."application_stage_changes" TO "anon";

GRANT SELECT ON "public"."application_stage_changes" TO "anon";

GRANT TRIGGER ON "public"."application_stage_changes" TO "anon";

GRANT TRUNCATE ON "public"."application_stage_changes" TO "anon";

GRANT UPDATE ON "public"."application_stage_changes" TO "anon";

GRANT DELETE ON "public"."application_stage_changes" TO "authenticated";

GRANT INSERT ON "public"."application_stage_changes" TO "authenticated";

GRANT REFERENCES ON "public"."application_stage_changes" TO "authenticated";

GRANT SELECT ON "public"."application_stage_changes" TO "authenticated";

GRANT TRIGGER ON "public"."application_stage_changes" TO "authenticated";

GRANT TRUNCATE ON "public"."application_stage_changes" TO "authenticated";

GRANT UPDATE ON "public"."application_stage_changes" TO "authenticated";

GRANT DELETE ON "public"."application_stage_changes" TO "service_role";

GRANT INSERT ON "public"."application_stage_changes" TO "service_role";

GRANT REFERENCES ON "public"."application_stage_changes" TO "service_role";

GRANT SELECT ON "public"."application_stage_changes" TO "service_role";

GRANT TRIGGER ON "public"."application_stage_changes" TO "service_role";

GRANT TRUNCATE ON "public"."application_stage_changes" TO "service_role";

GRANT UPDATE ON "public"."application_stage_changes" TO "service_role";

CREATE UNIQUE INDEX CONCURRENTLY application_stage_changes_pkey ON public.application_stage_changes USING btree (id);

ALTER TABLE "public"."application_stage_changes" ADD CONSTRAINT "application_stage_changes_pkey" PRIMARY KEY USING INDEX "application_stage_changes_pkey";

CREATE INDEX CONCURRENTLY application_stage_changes_application_id_idx ON public.application_stage_changes USING btree (application_id);

CREATE TRIGGER set_application_stage_changes_sales_id_trigger BEFORE INSERT ON public.application_stage_changes FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

CREATE TABLE "public"."applications" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"job_id" bigint NOT NULL,
	"contact_id" bigint NOT NULL,
	"stage_id" bigint NOT NULL,
	"stage_entered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"index" smallint DEFAULT 0 NOT NULL,
	"submitted_at" timestamp with time zone,
	"submitted_by" bigint,
	"rejection_reason" text COLLATE "pg_catalog"."default",
	"rejected_at" timestamp with time zone,
	"source" text COLLATE "pg_catalog"."default",
	"sales_id" bigint
);

CREATE POLICY "Enable delete for authenticated users only" ON "public"."applications"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."applications"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."applications"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."applications"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."applications" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."applications" TO "anon";

GRANT INSERT ON "public"."applications" TO "anon";

GRANT REFERENCES ON "public"."applications" TO "anon";

GRANT SELECT ON "public"."applications" TO "anon";

GRANT TRIGGER ON "public"."applications" TO "anon";

GRANT TRUNCATE ON "public"."applications" TO "anon";

GRANT UPDATE ON "public"."applications" TO "anon";

GRANT DELETE ON "public"."applications" TO "authenticated";

GRANT INSERT ON "public"."applications" TO "authenticated";

GRANT REFERENCES ON "public"."applications" TO "authenticated";

GRANT SELECT ON "public"."applications" TO "authenticated";

GRANT TRIGGER ON "public"."applications" TO "authenticated";

GRANT TRUNCATE ON "public"."applications" TO "authenticated";

GRANT UPDATE ON "public"."applications" TO "authenticated";

GRANT DELETE ON "public"."applications" TO "service_role";

GRANT INSERT ON "public"."applications" TO "service_role";

GRANT REFERENCES ON "public"."applications" TO "service_role";

GRANT SELECT ON "public"."applications" TO "service_role";

GRANT TRIGGER ON "public"."applications" TO "service_role";

GRANT TRUNCATE ON "public"."applications" TO "service_role";

GRANT UPDATE ON "public"."applications" TO "service_role";

CREATE UNIQUE INDEX CONCURRENTLY applications_job_id_contact_id_key ON public.applications USING btree (job_id, contact_id);

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_job_id_contact_id_key" UNIQUE USING INDEX "applications_job_id_contact_id_key";

CREATE UNIQUE INDEX CONCURRENTLY applications_pkey ON public.applications USING btree (id);

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_pkey" PRIMARY KEY USING INDEX "applications_pkey";

CREATE INDEX CONCURRENTLY applications_contact_id_idx ON public.applications USING btree (contact_id);

CREATE INDEX CONCURRENTLY applications_job_id_idx ON public.applications USING btree (job_id);

CREATE INDEX CONCURRENTLY applications_stage_id_idx ON public.applications USING btree (stage_id);

ALTER TABLE "public"."application_stage_changes" ADD CONSTRAINT "application_stage_changes_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."application_stage_changes" VALIDATE CONSTRAINT "application_stage_changes_application_id_fkey";

CREATE TRIGGER set_applications_sales_id_trigger BEFORE INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."configuration" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."configuration" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."configuration" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."configuration" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."configuration" TO "authenticated";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."configuration" TO "service_role";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."favicons_excluded_domains" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."favicons_excluded_domains" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."favicons_excluded_domains" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."favicons_excluded_domains" TO "anon";

CREATE TABLE "public"."interviews" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"application_id" bigint NOT NULL,
	"stage_id" bigint,
	"scheduled_at" timestamp with time zone NOT NULL,
	"duration_minutes" smallint DEFAULT 60 NOT NULL,
	"format" text COLLATE "pg_catalog"."default" DEFAULT 'video'::text NOT NULL,
	"location" text COLLATE "pg_catalog"."default",
	"interviewers" text COLLATE "pg_catalog"."default",
	"status" text COLLATE "pg_catalog"."default" DEFAULT 'scheduled'::text NOT NULL,
	"outcome" text COLLATE "pg_catalog"."default",
	"rating" smallint,
	"feedback" text COLLATE "pg_catalog"."default",
	"sales_id" bigint
);

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_format_check" CHECK((format = ANY (ARRAY['phone'::text, 'video'::text, 'on_site'::text])));

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_outcome_check" CHECK(((outcome IS NULL) OR (outcome = ANY (ARRAY['advance'::text, 'hold'::text, 'reject'::text]))));

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_rating_check" CHECK(((rating IS NULL) OR ((rating >= 1) AND (rating <= 5))));

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_status_check" CHECK((status = ANY (ARRAY['scheduled'::text, 'completed'::text, 'cancelled'::text, 'no_show'::text])));

CREATE POLICY "Enable delete for authenticated users only" ON "public"."interviews"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."interviews"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."interviews"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."interviews"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."interviews" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."interviews" TO "anon";

GRANT INSERT ON "public"."interviews" TO "anon";

GRANT REFERENCES ON "public"."interviews" TO "anon";

GRANT SELECT ON "public"."interviews" TO "anon";

GRANT TRIGGER ON "public"."interviews" TO "anon";

GRANT TRUNCATE ON "public"."interviews" TO "anon";

GRANT UPDATE ON "public"."interviews" TO "anon";

GRANT DELETE ON "public"."interviews" TO "authenticated";

GRANT INSERT ON "public"."interviews" TO "authenticated";

GRANT REFERENCES ON "public"."interviews" TO "authenticated";

GRANT SELECT ON "public"."interviews" TO "authenticated";

GRANT TRIGGER ON "public"."interviews" TO "authenticated";

GRANT TRUNCATE ON "public"."interviews" TO "authenticated";

GRANT UPDATE ON "public"."interviews" TO "authenticated";

GRANT DELETE ON "public"."interviews" TO "service_role";

GRANT INSERT ON "public"."interviews" TO "service_role";

GRANT REFERENCES ON "public"."interviews" TO "service_role";

GRANT SELECT ON "public"."interviews" TO "service_role";

GRANT TRIGGER ON "public"."interviews" TO "service_role";

GRANT TRUNCATE ON "public"."interviews" TO "service_role";

GRANT UPDATE ON "public"."interviews" TO "service_role";

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."interviews" VALIDATE CONSTRAINT "interviews_application_id_fkey";

CREATE UNIQUE INDEX CONCURRENTLY interviews_pkey ON public.interviews USING btree (id);

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_pkey" PRIMARY KEY USING INDEX "interviews_pkey";

CREATE INDEX CONCURRENTLY interviews_application_id_idx ON public.interviews USING btree (application_id);

CREATE TRIGGER set_interviews_sales_id_trigger BEFORE INSERT ON public.interviews FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

CREATE TABLE "public"."job_types" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text COLLATE "pg_catalog"."default" NOT NULL,
	"pipeline_id" bigint NOT NULL,
	"default_employment_type" text COLLATE "pg_catalog"."default",
	"archived_at" timestamp with time zone
);

CREATE POLICY "Enable delete for authenticated users only" ON "public"."job_types"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."job_types"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."job_types"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."job_types"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."job_types" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."job_types" TO "anon";

GRANT INSERT ON "public"."job_types" TO "anon";

GRANT REFERENCES ON "public"."job_types" TO "anon";

GRANT SELECT ON "public"."job_types" TO "anon";

GRANT TRIGGER ON "public"."job_types" TO "anon";

GRANT TRUNCATE ON "public"."job_types" TO "anon";

GRANT UPDATE ON "public"."job_types" TO "anon";

GRANT DELETE ON "public"."job_types" TO "authenticated";

GRANT INSERT ON "public"."job_types" TO "authenticated";

GRANT REFERENCES ON "public"."job_types" TO "authenticated";

GRANT SELECT ON "public"."job_types" TO "authenticated";

GRANT TRIGGER ON "public"."job_types" TO "authenticated";

GRANT TRUNCATE ON "public"."job_types" TO "authenticated";

GRANT UPDATE ON "public"."job_types" TO "authenticated";

GRANT DELETE ON "public"."job_types" TO "service_role";

GRANT INSERT ON "public"."job_types" TO "service_role";

GRANT REFERENCES ON "public"."job_types" TO "service_role";

GRANT SELECT ON "public"."job_types" TO "service_role";

GRANT TRIGGER ON "public"."job_types" TO "service_role";

GRANT TRUNCATE ON "public"."job_types" TO "service_role";

GRANT UPDATE ON "public"."job_types" TO "service_role";

CREATE UNIQUE INDEX CONCURRENTLY job_types_name_key ON public.job_types USING btree (name);

ALTER TABLE "public"."job_types" ADD CONSTRAINT "job_types_name_key" UNIQUE USING INDEX "job_types_name_key";

CREATE UNIQUE INDEX CONCURRENTLY job_types_pkey ON public.job_types USING btree (id);

ALTER TABLE "public"."job_types" ADD CONSTRAINT "job_types_pkey" PRIMARY KEY USING INDEX "job_types_pkey";

CREATE TABLE "public"."jobs" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"title" text COLLATE "pg_catalog"."default" NOT NULL,
	"company_id" bigint NOT NULL,
	"hiring_manager_id" bigint,
	"job_type_id" bigint NOT NULL,
	"pipeline_id" bigint NOT NULL,
	"status" text COLLATE "pg_catalog"."default" DEFAULT 'open'::text NOT NULL,
	"location" text COLLATE "pg_catalog"."default",
	"workplace" text COLLATE "pg_catalog"."default" DEFAULT 'hybrid'::text NOT NULL,
	"employment_type" text COLLATE "pg_catalog"."default" DEFAULT 'permanent'::text NOT NULL,
	"salary_min" integer,
	"salary_max" integer,
	"fee_percent" numeric(5,2),
	"openings" smallint DEFAULT 1 NOT NULL,
	"skills" text[] COLLATE "pg_catalog"."default" DEFAULT '{}'::text[] NOT NULL,
	"description" text COLLATE "pg_catalog"."default",
	"sales_id" bigint,
	"opened_at" date DEFAULT CURRENT_DATE NOT NULL,
	"closed_at" date,
	"fts" tsvector GENERATED ALWAYS AS ((setweight(search_document(VARIADIC ARRAY[title]), 'A'::"char") || search_document(VARIADIC (ARRAY[location, description] || skills)))) STORED
);

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_employment_type_check" CHECK((employment_type = ANY (ARRAY['permanent'::text, 'contract'::text, 'temporary'::text])));

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_status_check" CHECK((status = ANY (ARRAY['open'::text, 'on_hold'::text, 'filled'::text, 'cancelled'::text])));

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_workplace_check" CHECK((workplace = ANY (ARRAY['on_site'::text, 'hybrid'::text, 'remote'::text])));

CREATE POLICY "Enable delete for authenticated users only" ON "public"."jobs"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."jobs"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."jobs"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."jobs"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."jobs" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."jobs" TO "anon";

GRANT INSERT ON "public"."jobs" TO "anon";

GRANT REFERENCES ON "public"."jobs" TO "anon";

GRANT SELECT ON "public"."jobs" TO "anon";

GRANT TRIGGER ON "public"."jobs" TO "anon";

GRANT TRUNCATE ON "public"."jobs" TO "anon";

GRANT UPDATE ON "public"."jobs" TO "anon";

GRANT DELETE ON "public"."jobs" TO "authenticated";

GRANT INSERT ON "public"."jobs" TO "authenticated";

GRANT REFERENCES ON "public"."jobs" TO "authenticated";

GRANT SELECT ON "public"."jobs" TO "authenticated";

GRANT TRIGGER ON "public"."jobs" TO "authenticated";

GRANT TRUNCATE ON "public"."jobs" TO "authenticated";

GRANT UPDATE ON "public"."jobs" TO "authenticated";

GRANT DELETE ON "public"."jobs" TO "service_role";

GRANT INSERT ON "public"."jobs" TO "service_role";

GRANT REFERENCES ON "public"."jobs" TO "service_role";

GRANT SELECT ON "public"."jobs" TO "service_role";

GRANT TRIGGER ON "public"."jobs" TO "service_role";

GRANT TRUNCATE ON "public"."jobs" TO "service_role";

GRANT UPDATE ON "public"."jobs" TO "service_role";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_job_type_id_fkey" FOREIGN KEY (job_type_id) REFERENCES job_types(id) NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_job_type_id_fkey";

CREATE UNIQUE INDEX CONCURRENTLY jobs_pkey ON public.jobs USING btree (id);

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_pkey" PRIMARY KEY USING INDEX "jobs_pkey";

CREATE INDEX CONCURRENTLY jobs_company_id_idx ON public.jobs USING btree (company_id);

CREATE INDEX CONCURRENTLY jobs_fts_idx ON public.jobs USING gin (fts);

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_job_id_fkey" FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."applications" VALIDATE CONSTRAINT "applications_job_id_fkey";

CREATE TRIGGER set_jobs_sales_id_trigger BEFORE INSERT ON public.jobs FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

CREATE TABLE "public"."offers" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"application_id" bigint NOT NULL,
	"salary" integer NOT NULL,
	"start_date" date,
	"status" text COLLATE "pg_catalog"."default" DEFAULT 'extended'::text NOT NULL,
	"extended_at" date,
	"responded_at" date,
	"notes" text COLLATE "pg_catalog"."default",
	"sales_id" bigint
);

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_status_check" CHECK((status = ANY (ARRAY['draft'::text, 'extended'::text, 'accepted'::text, 'declined'::text, 'withdrawn'::text])));

CREATE POLICY "Enable delete for authenticated users only" ON "public"."offers"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."offers"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."offers"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."offers"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."offers" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."offers" TO "anon";

GRANT INSERT ON "public"."offers" TO "anon";

GRANT REFERENCES ON "public"."offers" TO "anon";

GRANT SELECT ON "public"."offers" TO "anon";

GRANT TRIGGER ON "public"."offers" TO "anon";

GRANT TRUNCATE ON "public"."offers" TO "anon";

GRANT UPDATE ON "public"."offers" TO "anon";

GRANT DELETE ON "public"."offers" TO "authenticated";

GRANT INSERT ON "public"."offers" TO "authenticated";

GRANT REFERENCES ON "public"."offers" TO "authenticated";

GRANT SELECT ON "public"."offers" TO "authenticated";

GRANT TRIGGER ON "public"."offers" TO "authenticated";

GRANT TRUNCATE ON "public"."offers" TO "authenticated";

GRANT UPDATE ON "public"."offers" TO "authenticated";

GRANT DELETE ON "public"."offers" TO "service_role";

GRANT INSERT ON "public"."offers" TO "service_role";

GRANT REFERENCES ON "public"."offers" TO "service_role";

GRANT SELECT ON "public"."offers" TO "service_role";

GRANT TRIGGER ON "public"."offers" TO "service_role";

GRANT TRUNCATE ON "public"."offers" TO "service_role";

GRANT UPDATE ON "public"."offers" TO "service_role";

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."offers" VALIDATE CONSTRAINT "offers_application_id_fkey";

CREATE UNIQUE INDEX CONCURRENTLY offers_pkey ON public.offers USING btree (id);

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_pkey" PRIMARY KEY USING INDEX "offers_pkey";

CREATE INDEX CONCURRENTLY offers_application_id_idx ON public.offers USING btree (application_id);

CREATE TRIGGER set_offers_sales_id_trigger BEFORE INSERT ON public.offers FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

CREATE TABLE "public"."pipeline_stages" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"pipeline_id" bigint NOT NULL,
	"name" text COLLATE "pg_catalog"."default" NOT NULL,
	"kind" text COLLATE "pg_catalog"."default" NOT NULL,
	"position" smallint NOT NULL,
	"color" text COLLATE "pg_catalog"."default",
	"sla_days" smallint
);

ALTER TABLE "public"."pipeline_stages" ADD CONSTRAINT "pipeline_stages_kind_check" CHECK((kind = ANY (ARRAY['active'::text, 'submitted'::text, 'interview'::text, 'offer'::text, 'placed'::text, 'rejected'::text])));

CREATE POLICY "Enable delete for authenticated users only" ON "public"."pipeline_stages"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."pipeline_stages"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."pipeline_stages"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."pipeline_stages"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."pipeline_stages" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."pipeline_stages" TO "anon";

GRANT INSERT ON "public"."pipeline_stages" TO "anon";

GRANT REFERENCES ON "public"."pipeline_stages" TO "anon";

GRANT SELECT ON "public"."pipeline_stages" TO "anon";

GRANT TRIGGER ON "public"."pipeline_stages" TO "anon";

GRANT TRUNCATE ON "public"."pipeline_stages" TO "anon";

GRANT UPDATE ON "public"."pipeline_stages" TO "anon";

GRANT DELETE ON "public"."pipeline_stages" TO "authenticated";

GRANT INSERT ON "public"."pipeline_stages" TO "authenticated";

GRANT REFERENCES ON "public"."pipeline_stages" TO "authenticated";

GRANT SELECT ON "public"."pipeline_stages" TO "authenticated";

GRANT TRIGGER ON "public"."pipeline_stages" TO "authenticated";

GRANT TRUNCATE ON "public"."pipeline_stages" TO "authenticated";

GRANT UPDATE ON "public"."pipeline_stages" TO "authenticated";

GRANT DELETE ON "public"."pipeline_stages" TO "service_role";

GRANT INSERT ON "public"."pipeline_stages" TO "service_role";

GRANT REFERENCES ON "public"."pipeline_stages" TO "service_role";

GRANT SELECT ON "public"."pipeline_stages" TO "service_role";

GRANT TRIGGER ON "public"."pipeline_stages" TO "service_role";

GRANT TRUNCATE ON "public"."pipeline_stages" TO "service_role";

GRANT UPDATE ON "public"."pipeline_stages" TO "service_role";

CREATE UNIQUE INDEX CONCURRENTLY pipeline_stages_pkey ON public.pipeline_stages USING btree (id);

ALTER TABLE "public"."pipeline_stages" ADD CONSTRAINT "pipeline_stages_pkey" PRIMARY KEY USING INDEX "pipeline_stages_pkey";

CREATE INDEX CONCURRENTLY pipeline_stages_pipeline_id_idx ON public.pipeline_stages USING btree (pipeline_id);

ALTER TABLE "public"."application_stage_changes" ADD CONSTRAINT "application_stage_changes_from_stage_id_fkey" FOREIGN KEY (from_stage_id) REFERENCES pipeline_stages(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."application_stage_changes" VALIDATE CONSTRAINT "application_stage_changes_from_stage_id_fkey";

ALTER TABLE "public"."application_stage_changes" ADD CONSTRAINT "application_stage_changes_to_stage_id_fkey" FOREIGN KEY (to_stage_id) REFERENCES pipeline_stages(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."application_stage_changes" VALIDATE CONSTRAINT "application_stage_changes_to_stage_id_fkey";

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_stage_id_fkey" FOREIGN KEY (stage_id) REFERENCES pipeline_stages(id) NOT VALID;

ALTER TABLE "public"."applications" VALIDATE CONSTRAINT "applications_stage_id_fkey";

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_stage_id_fkey" FOREIGN KEY (stage_id) REFERENCES pipeline_stages(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."interviews" VALIDATE CONSTRAINT "interviews_stage_id_fkey";

CREATE TABLE "public"."pipelines" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text COLLATE "pg_catalog"."default" NOT NULL,
	"description" text COLLATE "pg_catalog"."default",
	"is_default" boolean DEFAULT false NOT NULL,
	"archived_at" timestamp with time zone
);

CREATE POLICY "Enable delete for authenticated users only" ON "public"."pipelines"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."pipelines"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."pipelines"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."pipelines"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."pipelines" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."pipelines" TO "anon";

GRANT INSERT ON "public"."pipelines" TO "anon";

GRANT REFERENCES ON "public"."pipelines" TO "anon";

GRANT SELECT ON "public"."pipelines" TO "anon";

GRANT TRIGGER ON "public"."pipelines" TO "anon";

GRANT TRUNCATE ON "public"."pipelines" TO "anon";

GRANT UPDATE ON "public"."pipelines" TO "anon";

GRANT DELETE ON "public"."pipelines" TO "authenticated";

GRANT INSERT ON "public"."pipelines" TO "authenticated";

GRANT REFERENCES ON "public"."pipelines" TO "authenticated";

GRANT SELECT ON "public"."pipelines" TO "authenticated";

GRANT TRIGGER ON "public"."pipelines" TO "authenticated";

GRANT TRUNCATE ON "public"."pipelines" TO "authenticated";

GRANT UPDATE ON "public"."pipelines" TO "authenticated";

GRANT DELETE ON "public"."pipelines" TO "service_role";

GRANT INSERT ON "public"."pipelines" TO "service_role";

GRANT REFERENCES ON "public"."pipelines" TO "service_role";

GRANT SELECT ON "public"."pipelines" TO "service_role";

GRANT TRIGGER ON "public"."pipelines" TO "service_role";

GRANT TRUNCATE ON "public"."pipelines" TO "service_role";

GRANT UPDATE ON "public"."pipelines" TO "service_role";

CREATE UNIQUE INDEX CONCURRENTLY pipelines_pkey ON public.pipelines USING btree (id);

ALTER TABLE "public"."pipelines" ADD CONSTRAINT "pipelines_pkey" PRIMARY KEY USING INDEX "pipelines_pkey";

CREATE UNIQUE INDEX CONCURRENTLY pipelines_single_default_idx ON public.pipelines USING btree (is_default) WHERE is_default;

ALTER TABLE "public"."job_types" ADD CONSTRAINT "job_types_pipeline_id_fkey" FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) NOT VALID;

ALTER TABLE "public"."job_types" VALIDATE CONSTRAINT "job_types_pipeline_id_fkey";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_pipeline_id_fkey" FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_pipeline_id_fkey";

ALTER TABLE "public"."pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_fkey" FOREIGN KEY (pipeline_id) REFERENCES pipelines(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."pipeline_stages" VALIDATE CONSTRAINT "pipeline_stages_pipeline_id_fkey";

CREATE TABLE "public"."placements" (
	"id" bigint NOT NULL GENERATED BY DEFAULT AS IDENTITY (INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1 NO CYCLE),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"application_id" bigint NOT NULL,
	"job_id" bigint NOT NULL,
	"contact_id" bigint NOT NULL,
	"company_id" bigint NOT NULL,
	"offer_id" bigint,
	"salary" integer NOT NULL,
	"start_date" date NOT NULL,
	"fee_percent" numeric(5,2) NOT NULL,
	"fee_amount" integer NOT NULL,
	"guarantee_end_date" date,
	"placed_at" date DEFAULT CURRENT_DATE NOT NULL,
	"invoice_status" text COLLATE "pg_catalog"."default" DEFAULT 'not_invoiced'::text NOT NULL,
	"sales_id" bigint
);

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_invoice_status_check" CHECK((invoice_status = ANY (ARRAY['not_invoiced'::text, 'invoiced'::text, 'paid'::text])));

CREATE POLICY "Enable delete for authenticated users only" ON "public"."placements"
	AS PERMISSIVE
	FOR DELETE
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON "public"."placements"
	AS PERMISSIVE
	FOR INSERT
	TO "authenticated"
	WITH CHECK (true);

CREATE POLICY "Enable read access for authenticated users" ON "public"."placements"
	AS PERMISSIVE
	FOR SELECT
	TO "authenticated"
	USING (true);

CREATE POLICY "Enable update for authenticated users only" ON "public"."placements"
	AS PERMISSIVE
	FOR UPDATE
	TO "authenticated"
	USING (true)
	WITH CHECK (true);

ALTER TABLE "public"."placements" ENABLE ROW LEVEL SECURITY;

GRANT DELETE ON "public"."placements" TO "anon";

GRANT INSERT ON "public"."placements" TO "anon";

GRANT REFERENCES ON "public"."placements" TO "anon";

GRANT SELECT ON "public"."placements" TO "anon";

GRANT TRIGGER ON "public"."placements" TO "anon";

GRANT TRUNCATE ON "public"."placements" TO "anon";

GRANT UPDATE ON "public"."placements" TO "anon";

GRANT DELETE ON "public"."placements" TO "authenticated";

GRANT INSERT ON "public"."placements" TO "authenticated";

GRANT REFERENCES ON "public"."placements" TO "authenticated";

GRANT SELECT ON "public"."placements" TO "authenticated";

GRANT TRIGGER ON "public"."placements" TO "authenticated";

GRANT TRUNCATE ON "public"."placements" TO "authenticated";

GRANT UPDATE ON "public"."placements" TO "authenticated";

GRANT DELETE ON "public"."placements" TO "service_role";

GRANT INSERT ON "public"."placements" TO "service_role";

GRANT REFERENCES ON "public"."placements" TO "service_role";

GRANT SELECT ON "public"."placements" TO "service_role";

GRANT TRIGGER ON "public"."placements" TO "service_role";

GRANT TRUNCATE ON "public"."placements" TO "service_role";

GRANT UPDATE ON "public"."placements" TO "service_role";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_application_id_fkey";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_job_id_fkey" FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_job_id_fkey";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_offer_id_fkey" FOREIGN KEY (offer_id) REFERENCES offers(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_offer_id_fkey";

CREATE UNIQUE INDEX CONCURRENTLY placements_application_id_key ON public.placements USING btree (application_id);

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_application_id_key" UNIQUE USING INDEX "placements_application_id_key";

CREATE UNIQUE INDEX CONCURRENTLY placements_pkey ON public.placements USING btree (id);

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_pkey" PRIMARY KEY USING INDEX "placements_pkey";

CREATE TRIGGER set_placements_sales_id_trigger BEFORE INSERT ON public.placements FOR EACH ROW EXECUTE FUNCTION set_sales_id_default();

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."tags" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."tags" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."tags" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."tags" TO "anon";

ALTER TABLE "public"."deal_notes" DROP CONSTRAINT "dealNotes_deal_id_fkey";

ALTER TABLE "public"."deal_notes" DROP CONSTRAINT "dealNotes_sales_id_fkey";

ALTER TABLE "public"."deals" DROP CONSTRAINT "deals_company_id_fkey";

ALTER TABLE "public"."deals" DROP CONSTRAINT "deals_sales_id_fkey";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."sales" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."sales" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."sales" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."sales" TO "anon";

ALTER TABLE "public"."application_stage_changes" ADD CONSTRAINT "application_stage_changes_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."application_stage_changes" VALIDATE CONSTRAINT "application_stage_changes_sales_id_fkey";

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."applications" VALIDATE CONSTRAINT "applications_sales_id_fkey";

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_submitted_by_fkey" FOREIGN KEY (submitted_by) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."applications" VALIDATE CONSTRAINT "applications_submitted_by_fkey";

ALTER TABLE "public"."interviews" ADD CONSTRAINT "interviews_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."interviews" VALIDATE CONSTRAINT "interviews_sales_id_fkey";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_sales_id_fkey";

ALTER TABLE "public"."offers" ADD CONSTRAINT "offers_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."offers" VALIDATE CONSTRAINT "offers_sales_id_fkey";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_sales_id_fkey" FOREIGN KEY (sales_id) REFERENCES sales(id) NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_sales_id_fkey";

DROP TRIGGER "on_deal_notes_attachments_updated_delete_note_attachments" ON "public"."deal_notes";

DROP TRIGGER "on_deal_notes_deleted_delete_note_attachments" ON "public"."deal_notes";

DROP TRIGGER "set_deal_notes_sales_id_trigger" ON "public"."deal_notes";

DROP TRIGGER "set_deal_sales_id_trigger" ON "public"."deals";

DROP VIEW "public"."activity_log";

ALTER TABLE "public"."contact_notes" ADD COLUMN "application_id" bigint;

ALTER TABLE "public"."contact_notes" ADD COLUMN "type" text COLLATE "pg_catalog"."default" DEFAULT 'note'::text NOT NULL;

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."contact_notes" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."contact_notes" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."contact_notes" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."contact_notes" TO "anon";

ALTER TABLE "public"."contact_notes" ADD CONSTRAINT "contact_notes_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."contact_notes" VALIDATE CONSTRAINT "contact_notes_application_id_fkey";

-- INDEX_BUILD: This might affect database performance. Concurrent index builds require a non-trivial amount of CPU, potentially affecting database performance. They also can take a while but do not lock out writes.
CREATE INDEX CONCURRENTLY contact_notes_application_id_idx ON public.contact_notes USING btree (application_id);

-- DELETES_DATA: Deletes all rows in the table (and the table itself)
DROP TABLE "public"."deal_notes";

DROP VIEW "public"."companies_summary";

-- DELETES_DATA: Deletes all rows in the table (and the table itself)
DROP TABLE "public"."deals";

DROP VIEW "public"."contacts_summary";

ALTER TABLE "public"."companies" ADD COLUMN "exclusive" boolean DEFAULT false NOT NULL;

ALTER TABLE "public"."companies" ADD COLUMN "fee_percent" numeric(5,2);

ALTER TABLE "public"."companies" ADD COLUMN "fee_type" text COLLATE "pg_catalog"."default" DEFAULT 'contingency'::text NOT NULL;

ALTER TABLE "public"."companies" ADD CONSTRAINT "companies_fee_type_check" CHECK((fee_type = ANY (ARRAY['contingency'::text, 'retained'::text]))) NOT VALID;

ALTER TABLE "public"."companies" VALIDATE CONSTRAINT "companies_fee_type_check";

ALTER TABLE "public"."companies" ADD COLUMN "guarantee_days" integer;

ALTER TABLE "public"."companies" ADD COLUMN "retainer_amount" integer;

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."companies" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."companies" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."companies" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."companies" TO "anon";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON UPDATE CASCADE ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_company_id_fkey";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_company_id_fkey" FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_company_id_fkey";

ALTER TABLE "public"."contacts" ADD COLUMN "available_from" date;

ALTER TABLE "public"."contacts" ADD COLUMN "consent_date" date;

ALTER TABLE "public"."contacts" ADD COLUMN "consent_legal_basis" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD CONSTRAINT "contacts_consent_legal_basis_check" CHECK(((consent_legal_basis IS NULL) OR (consent_legal_basis = ANY (ARRAY['consent'::text, 'legitimate_interest'::text, 'contract'::text])))) NOT VALID;

ALTER TABLE "public"."contacts" VALIDATE CONSTRAINT "contacts_consent_legal_basis_check";

ALTER TABLE "public"."contacts" ADD COLUMN "contact_type" text COLLATE "pg_catalog"."default" DEFAULT 'candidate'::text NOT NULL;

ALTER TABLE "public"."contacts" ADD CONSTRAINT "contacts_contact_type_check" CHECK((contact_type = ANY (ARRAY['candidate'::text, 'client_contact'::text]))) NOT VALID;

ALTER TABLE "public"."contacts" VALIDATE CONSTRAINT "contacts_contact_type_check";

ALTER TABLE "public"."contacts" ADD COLUMN "current_company" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "expected_salary" integer;

ALTER TABLE "public"."contacts" ADD COLUMN "location" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "pronouns" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "resume" jsonb;

ALTER TABLE "public"."contacts" ADD COLUMN "resume_text" text COLLATE "pg_catalog"."default";

ALTER TABLE "public"."contacts" ADD COLUMN "skills" text[] COLLATE "pg_catalog"."default" DEFAULT '{}'::text[] NOT NULL;

ALTER TABLE "public"."contacts" ADD COLUMN "source" text COLLATE "pg_catalog"."default";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."contacts" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."contacts" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."contacts" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."contacts" TO "anon";

-- Rebuild contacts.fts with the candidate fields (08_search.sql). A generated
-- column expression can't be altered, so it is dropped and re-added with its
-- index, as in 20261102084227_global_search_rank_name_matches.sql.
alter table public.contacts drop column fts;

alter table public.contacts add column fts tsvector generated always as (
    setweight(public.search_document(first_name, last_name), 'A')
    || public.search_document(
        variadic array[
            title,
            background,
            jsonb_path_query_array(email_jsonb, '$[*]."email"')::text,
            jsonb_path_query_array(phone_jsonb, '$[*]."number"')::text,
            current_company,
            location,
            resume_text
        ] || skills
    )
) stored;

create index contacts_fts_idx on public.contacts using gin (fts);

alter table public.contacts alter column fts set statistics 10000;

CREATE VIEW "public"."activity_log" WITH (security_invoker=on) AS
 SELECT ('company.'::text || c.id) || '.created'::text AS id,
    'company.created'::text AS type,
    c.created_at AS date,
    c.id AS company_id,
    c.sales_id,
    (to_jsonb(c.*) - 'fts'::text)::json AS company,
    NULL::json AS contact,
    NULL::json AS contact_note
   FROM companies c
UNION ALL
 SELECT ('contact.'::text || co.id) || '.created'::text AS id,
    'contact.created'::text AS type,
    co.first_seen AS date,
    co.company_id,
    co.sales_id,
    NULL::json AS company,
    (to_jsonb(co.*) - 'fts'::text)::json AS contact,
    NULL::json AS contact_note
   FROM contacts co
UNION ALL
 SELECT ('contactNote.'::text || cn.id) || '.created'::text AS id,
    'contactNote.created'::text AS type,
    cn.date,
    co.company_id,
    cn.sales_id,
    NULL::json AS company,
    NULL::json AS contact,
    (to_jsonb(cn.*) - 'fts'::text)::json AS contact_note
   FROM contact_notes cn
     LEFT JOIN contacts co ON co.id = cn.contact_id;;

CREATE VIEW "public"."applications_summary" WITH (security_invoker=on) AS
 SELECT a.id,
    a.created_at,
    a.job_id,
    a.contact_id,
    a.stage_id,
    a.stage_entered_at,
    a.index,
    a.submitted_at,
    a.submitted_by,
    a.rejection_reason,
    a.rejected_at,
    a.source,
    a.sales_id,
    co.first_name,
    co.last_name,
    co.avatar,
    co.title,
    co.location,
    j.title AS job_title,
    j.status AS job_status,
    j.company_id,
    j.sales_id AS job_sales_id,
    c.name AS company_name,
    ps.name AS stage_name,
    ps.kind AS stage_kind,
    ps."position" AS stage_position,
    EXTRACT(day FROM now() - a.stage_entered_at)::integer AS days_in_stage,
    ( SELECT min(i.scheduled_at) AS min
           FROM interviews i
          WHERE i.application_id = a.id AND i.status = 'scheduled'::text AND i.scheduled_at >= now()) AS next_interview_at
   FROM applications a
     JOIN contacts co ON co.id = a.contact_id
     JOIN jobs j ON j.id = a.job_id
     LEFT JOIN companies c ON c.id = j.company_id
     JOIN pipeline_stages ps ON ps.id = a.stage_id;;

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
    count(DISTINCT co.id) AS nb_contacts,
    count(DISTINCT j.id) FILTER (WHERE j.status = 'open'::text) AS nb_open_jobs
   FROM companies c
     LEFT JOIN contacts co ON c.id = co.company_id
     LEFT JOIN jobs j ON c.id = j.company_id
  GROUP BY c.id;;

CREATE VIEW "public"."jobs_summary" WITH (security_invoker=on) AS
 SELECT j.id,
    j.created_at,
    j.title,
    j.company_id,
    j.hiring_manager_id,
    j.job_type_id,
    j.pipeline_id,
    j.status,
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
    COALESCE(( SELECT jsonb_object_agg(counts.stage_id, counts.n) AS jsonb_object_agg
           FROM ( SELECT a.stage_id,
                    count(*) AS n
                   FROM applications a
                     JOIN pipeline_stages ps ON ps.id = a.stage_id
                  WHERE a.job_id = j.id AND ps.kind <> 'rejected'::text
                  GROUP BY a.stage_id) counts), '{}'::jsonb) AS stage_counts,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.job_id = j.id AND (ps.kind <> ALL (ARRAY['placed'::text, 'rejected'::text]))) AS active_count,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.job_id = j.id AND ps.kind = 'placed'::text) AS placed_count,
    COALESCE(j.closed_at, CURRENT_DATE) - j.opened_at AS days_open,
    COALESCE(j.fee_percent, c.fee_percent) AS effective_fee_percent
   FROM jobs j
     LEFT JOIN companies c ON c.id = j.company_id
     LEFT JOIN job_types jt ON jt.id = j.job_type_id
     LEFT JOIN sales s ON s.id = j.sales_id
     LEFT JOIN contacts hm ON hm.id = j.hiring_manager_id;;

CREATE VIEW "public"."placements_summary" WITH (security_invoker=on) AS
 SELECT p.id,
    p.created_at,
    p.application_id,
    p.job_id,
    p.contact_id,
    p.company_id,
    p.offer_id,
    p.salary,
    p.start_date,
    p.fee_percent,
    p.fee_amount,
    p.guarantee_end_date,
    p.placed_at,
    p.invoice_status,
    p.sales_id,
    co.first_name,
    co.last_name,
    j.title AS job_title,
    c.name AS company_name,
    NULLIF(concat_ws(' '::text, s.first_name, s.last_name), ''::text) AS recruiter_name
   FROM placements p
     LEFT JOIN contacts co ON co.id = p.contact_id
     LEFT JOIN jobs j ON j.id = p.job_id
     LEFT JOIN companies c ON c.id = p.company_id
     LEFT JOIN sales s ON s.id = p.sales_id;;

CREATE VIEW "public"."submissions" WITH (security_invoker=on) AS
 SELECT a.id,
    a.job_id,
    a.contact_id,
    a.stage_id,
    a.submitted_at,
    a.submitted_by,
    a.rejection_reason,
    a.rejected_at,
    co.first_name,
    co.last_name,
    co.avatar,
    j.title AS job_title,
    j.company_id,
    c.name AS company_name,
    NULLIF(concat_ws(' '::text, s.first_name, s.last_name), ''::text) AS submitted_by_name,
    ps.name AS stage_name,
    ps.kind AS stage_kind
   FROM applications a
     JOIN contacts co ON co.id = a.contact_id
     JOIN jobs j ON j.id = a.job_id
     LEFT JOIN companies c ON c.id = j.company_id
     LEFT JOIN sales s ON s.id = a.submitted_by
     JOIN pipeline_stages ps ON ps.id = a.stage_id
  WHERE a.submitted_at IS NOT NULL;;

ALTER TABLE "public"."applications" ADD CONSTRAINT "applications_contact_id_fkey" FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."applications" VALIDATE CONSTRAINT "applications_contact_id_fkey";

ALTER TABLE "public"."jobs" ADD CONSTRAINT "jobs_hiring_manager_id_fkey" FOREIGN KEY (hiring_manager_id) REFERENCES contacts(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."jobs" VALIDATE CONSTRAINT "jobs_hiring_manager_id_fkey";

ALTER TABLE "public"."placements" ADD CONSTRAINT "placements_contact_id_fkey" FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE NOT VALID;

ALTER TABLE "public"."placements" VALIDATE CONSTRAINT "placements_contact_id_fkey";

ALTER TABLE "public"."tasks" ADD COLUMN "application_id" bigint;

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT DELETE ON "public"."tasks" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT INSERT ON "public"."tasks" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT SELECT ON "public"."tasks" TO "anon";

-- AUTHZ_UPDATE: Granting privileges could allow unauthorized access to data.
GRANT UPDATE ON "public"."tasks" TO "anon";

ALTER TABLE "public"."tasks" ADD CONSTRAINT "tasks_application_id_fkey" FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE SET NULL NOT VALID;

ALTER TABLE "public"."tasks" VALIDATE CONSTRAINT "tasks_application_id_fkey";

-- INDEX_BUILD: This might affect database performance. Concurrent index builds require a non-trivial amount of CPU, potentially affecting database performance. They also can take a while but do not lock out writes.
CREATE INDEX CONCURRENTLY tasks_application_id_idx ON public.tasks USING btree (application_id);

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
    jsonb_path_query_array(co.email_jsonb, '$[*]."email"'::jsonpath)::text AS email_fts,
    jsonb_path_query_array(co.phone_jsonb, '$[*]."number"'::jsonpath)::text AS phone_fts,
    c.name AS company_name,
    count(DISTINCT t.id) FILTER (WHERE t.done_date IS NULL) AS nb_tasks,
    ( SELECT count(*) AS count
           FROM applications a
             JOIN pipeline_stages ps ON ps.id = a.stage_id
          WHERE a.contact_id = co.id AND (ps.kind <> ALL (ARRAY['placed'::text, 'rejected'::text]))) AS active_applications
   FROM contacts co
     LEFT JOIN tasks t ON co.id = t.contact_id
     LEFT JOIN companies c ON co.company_id = c.id
  GROUP BY co.id, c.name;;


-- global_search was dropped and recreated above: restore its grants.
revoke execute on function public.global_search(text, text[], integer) from public, anon;
grant execute on function public.global_search(text, text[], integer) to authenticated, service_role;

--
-- Seed data: the three pipelines and four job types of docs/design/pipelines.md,
-- so a fresh database is usable right away.
--
with agency as (
    insert into public.pipelines (name, description, is_default)
    values ('Agency – tech', 'Agency recruiting for tech roles, with a client submission step', true)
    returning id
), exec_search as (
    insert into public.pipelines (name, description)
    values ('Executive search', 'Retained search: research, longlist, shortlist, two interview rounds, references')
    returning id
), in_house as (
    insert into public.pipelines (name, description)
    values ('In-house hiring', 'Direct hiring without a client submission step')
    returning id
), stages as (
    insert into public.pipeline_stages (pipeline_id, name, kind, position, sla_days)
    select agency.id, s.name, s.kind, s.position, s.sla_days
    from agency, (values
        ('Sourced', 'active', 0, null::smallint),
        ('Screening', 'active', 1, null),
        ('Tech test', 'active', 2, 7),
        ('Submitted to client', 'submitted', 3, null),
        ('Client interview', 'interview', 4, null),
        ('Offer', 'offer', 5, null),
        ('Placed', 'placed', 6, null),
        ('Rejected', 'rejected', 7, null)
    ) as s(name, kind, position, sla_days)
    union all
    select exec_search.id, s.name, s.kind, s.position, s.sla_days
    from exec_search, (values
        ('Research', 'active', 0, null::smallint),
        ('Longlist', 'active', 1, null),
        ('Shortlist', 'submitted', 2, null),
        ('First interview', 'interview', 3, null),
        ('Final interview', 'interview', 4, null),
        ('References', 'active', 5, null),
        ('Offer', 'offer', 6, null),
        ('Placed', 'placed', 7, null),
        ('Rejected', 'rejected', 8, null)
    ) as s(name, kind, position, sla_days)
    union all
    select in_house.id, s.name, s.kind, s.position, s.sla_days
    from in_house, (values
        ('Applied', 'active', 0, null::smallint),
        ('Phone screen', 'active', 1, 3),
        ('Onsite', 'interview', 2, null),
        ('Offer', 'offer', 3, null),
        ('Hired', 'placed', 4, null),
        ('Rejected', 'rejected', 5, null)
    ) as s(name, kind, position, sla_days)
    returning id
)
insert into public.job_types (name, pipeline_id, default_employment_type)
select 'Tech – permanent', agency.id, 'permanent' from agency
union all
select 'Contract / interim', agency.id, 'contract' from agency
union all
select 'Executive search', exec_search.id, 'permanent' from exec_search
union all
select 'In-house role', in_house.id, 'permanent' from in_house;
