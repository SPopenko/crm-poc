DROP VIEW "public"."contacts_summary";

ALTER TABLE "public"."contacts" ADD COLUMN "intake" jsonb;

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
          WHERE a.contact_id = co.id AND (ps.kind <> ALL (ARRAY['placed'::text, 'rejected'::text, 'recommended'::text, 'declined'::text]))) AS active_applications,
    co.intake
   FROM contacts co
     LEFT JOIN tasks t ON co.id = t.contact_id
     LEFT JOIN companies c ON co.company_id = c.id
  GROUP BY co.id, c.name;

