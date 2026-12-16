CREATE OR REPLACE VIEW "public"."applications_summary" WITH (security_invoker=on) AS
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
          WHERE i.application_id = a.id AND i.status = 'scheduled'::text AND i.scheduled_at >= now()) AS next_interview_at,
    co.civilian_job,
    co.city
   FROM applications a
     JOIN contacts co ON co.id = a.contact_id
     JOIN jobs j ON j.id = a.job_id
     LEFT JOIN companies c ON c.id = j.company_id
     JOIN pipeline_stages ps ON ps.id = a.stage_id;
