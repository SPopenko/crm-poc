CREATE OR REPLACE VIEW "public"."jobs_summary" WITH (security_invoker=on) AS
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
    COALESCE(j.fee_percent, c.fee_percent) AS effective_fee_percent,
    array_to_string(j.skills, ' '::text) AS skills_text
   FROM jobs j
     LEFT JOIN companies c ON c.id = j.company_id
     LEFT JOIN job_types jt ON jt.id = j.job_type_id
     LEFT JOIN sales s ON s.id = j.sales_id
     LEFT JOIN contacts hm ON hm.id = j.hiring_manager_id
     LEFT JOIN unit_contact_points dm ON dm.id = j.decision_maker_id;
