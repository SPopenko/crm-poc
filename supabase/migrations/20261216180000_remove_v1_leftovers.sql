-- Story #86: remove the v1 leftovers (fees, guarantee, invoices, offers,
-- placements, job types, hiring managers) and the legacy stage kinds.

drop view if exists public.placements_summary;
drop view if exists public.companies_summary;
drop view if exists public.contacts_summary;
drop view if exists public.jobs_summary;

-- Hiring-manager contacts are replaced by unit contact points
delete from public.contacts where contact_type = 'client_contact';
alter table public.contacts drop constraint if exists contacts_contact_type_check;
alter table public.contacts
    add constraint contacts_contact_type_check check (contact_type = 'candidate');

drop table if exists public.placements;
drop table if exists public.offers;

-- Legacy stage kinds map onto the v1.1 kinds
alter table public.pipeline_stages drop constraint if exists pipeline_stages_kind_check;
update public.pipeline_stages set kind = 'in_progress' where kind in ('active', 'submitted', 'offer');
update public.pipeline_stages set kind = 'recommended' where kind = 'placed';
update public.pipeline_stages set kind = 'declined' where kind = 'rejected';
alter table public.pipeline_stages
    add constraint pipeline_stages_kind_check check (kind in ('in_progress', 'interview', 'recommended', 'declined'));


CREATE OR REPLACE FUNCTION "public"."merge_contacts"("loser_id" bigint, "winner_id" bigint) RETURNS bigint
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
$$;

alter table public.jobs drop constraint if exists jobs_hiring_manager_id_fkey;
alter table public.jobs drop constraint if exists jobs_job_type_id_fkey;
alter table public.jobs drop column if exists hiring_manager_id;
alter table public.jobs drop column if exists job_type_id;
alter table public.jobs drop column if exists fee_percent;

drop table if exists public.job_types;

alter table public.companies drop constraint if exists companies_fee_type_check;
alter table public.companies drop column if exists fee_percent;
alter table public.companies drop column if exists fee_type;
alter table public.companies drop column if exists retainer_amount;
alter table public.companies drop column if exists exclusive;
alter table public.companies drop column if exists guarantee_days;

create view public.companies_summary with (security_invoker = on) as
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
    c.sales_id,
    c.context_links,
    c.country,
    c.description,
    c.revenue,
    c.tax_identifier,
    c.logo,
    c.unit_type,
    c.region,
    c.notes,
    count(distinct co.id) as nb_contacts,
    count(distinct j.id) filter (where j.status = 'active') as nb_open_jobs,
    (select count(*) from public.unit_contact_points cp where cp.company_id = c.id) as nb_contact_points,
    coalesce(array_remove(array_agg(distinct j.sales_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.sales_id is null) as nb_unassigned_open_jobs
from public.companies c
    left join public.contacts co on c.id = co.company_id
    left join public.jobs j on c.id = j.company_id
group by c.id;

create view public.contacts_summary with (security_invoker = on) as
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
    (jsonb_path_query_array(co.email_jsonb, '$[*]."email"'))::text as email_fts,
    (jsonb_path_query_array(co.phone_jsonb, '$[*]."number"'))::text as phone_fts,
    c.name as company_name,
    count(distinct t.id) filter (where t.done_date is null) as nb_tasks,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.contact_id = co.id and ps.kind not in ('recommended', 'declined')
    ) as active_applications,
    co.intake
from public.contacts co
    left join public.tasks t on co.id = t.contact_id
    left join public.companies c on co.company_id = c.id
group by co.id, c.name;

create view public.jobs_summary with (security_invoker = on) as
select
    j.*,
    c.name as company_name,
    nullif(concat_ws(' ', s.first_name, s.last_name), '') as recruiter_name,
    dm.name as decision_maker_name,
    coalesce((
        select jsonb_object_agg(counts.stage_id, counts.n)
        from (
            select a.stage_id, count(*) as n
            from public.applications a
                join public.pipeline_stages ps on ps.id = a.stage_id
            where a.job_id = j.id and ps.kind not in ('declined')
            group by a.stage_id
        ) counts
    ), '{}'::jsonb) as stage_counts,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.job_id = j.id and ps.kind not in ('recommended', 'declined')
    ) as active_count,
    (
        select count(*)
        from public.applications a
            join public.pipeline_stages ps on ps.id = a.stage_id
        where a.job_id = j.id and ps.kind = 'recommended'
    ) as placed_count,
    (coalesce(j.closed_at, current_date) - j.opened_at) as days_open,
    array_to_string(j.skills, ' ') as skills_text
from public.jobs j
    left join public.companies c on c.id = j.company_id
    left join public.sales s on s.id = j.sales_id
    left join public.unit_contact_points dm on dm.id = j.decision_maker_id;

grant all on table public.companies_summary to anon;
grant all on table public.companies_summary to authenticated;
grant all on table public.companies_summary to service_role;
grant all on table public.contacts_summary to anon;
grant all on table public.contacts_summary to authenticated;
grant all on table public.contacts_summary to service_role;
grant all on table public.jobs_summary to anon;
grant all on table public.jobs_summary to authenticated;
grant all on table public.jobs_summary to service_role;
