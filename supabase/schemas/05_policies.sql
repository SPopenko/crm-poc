--
-- Row Level Security
-- This file declares RLS policies for all tables.
--

-- Enable RLS on all tables
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.contact_notes enable row level security;
alter table public.sales enable row level security;
alter table public.tags enable row level security;
alter table public.tasks enable row level security;
alter table public.configuration enable row level security;
alter table public.favicons_excluded_domains enable row level security;
alter table public.user_invitations enable row level security;
alter table public.pipelines enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.job_types enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.application_stage_changes enable row level security;
alter table public.interviews enable row level security;
alter table public.offers enable row level security;
alter table public.placements enable row level security;
alter table public.unit_contact_points enable row level security;
alter table public.recommendation_letters enable row level security;
alter table public.candidate_id_aliases enable row level security;
alter table public.audit_log enable row level security;
-- api_keys has no policy on purpose: only the service role (edge function) reads it
alter table public.api_keys enable row level security;

-- Companies
create policy "Enable read access for authenticated users" on public.companies for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.companies for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.companies for update to authenticated using (true) with check (true);
create policy "Company Delete Policy" on public.companies for delete to authenticated using (true);

-- Contacts
create policy "Enable read access for authenticated users" on public.contacts for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.contacts for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.contacts for update to authenticated using (true) with check (true);
create policy "Contact Delete Policy" on public.contacts for delete to authenticated using (true);

-- Contact Notes
create policy "Enable read access for authenticated users" on public.contact_notes for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.contact_notes for insert to authenticated with check (true);
create policy "Contact Notes Update policy" on public.contact_notes for update to authenticated using (true);
create policy "Contact Notes Delete Policy" on public.contact_notes for delete to authenticated using (true);

-- Sales
create policy "Enable read access for authenticated users" on public.sales for select to authenticated using (true);

-- Tags
create policy "Enable read access for authenticated users" on public.tags for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.tags for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.tags for update to authenticated using (true);
create policy "Enable delete for authenticated users only" on public.tags for delete to authenticated using (true);

-- Tasks
create policy "Enable read access for authenticated users" on public.tasks for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.tasks for insert to authenticated with check (true);
create policy "Task Update Policy" on public.tasks for update to authenticated using (true);
create policy "Task Delete Policy" on public.tasks for delete to authenticated using (true);

-- pipelines
create policy "Enable read access for authenticated users" on public.pipelines for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.pipelines for insert to authenticated with check (public.is_admin());
create policy "Enable update for authenticated users only" on public.pipelines for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Enable delete for authenticated users only" on public.pipelines for delete to authenticated using (public.is_admin());

-- pipeline_stages
create policy "Enable read access for authenticated users" on public.pipeline_stages for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.pipeline_stages for insert to authenticated with check (public.is_admin());
create policy "Enable update for authenticated users only" on public.pipeline_stages for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Enable delete for authenticated users only" on public.pipeline_stages for delete to authenticated using (public.is_admin());

-- job_types
create policy "Enable read access for authenticated users" on public.job_types for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.job_types for insert to authenticated with check (public.is_admin());
create policy "Enable update for authenticated users only" on public.job_types for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Enable delete for authenticated users only" on public.job_types for delete to authenticated using (public.is_admin());

-- jobs
create policy "Enable read access for authenticated users" on public.jobs for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.jobs for insert to authenticated with check (true);
create policy "Vacancy update: administrator or working recruiter" on public.jobs for update to authenticated
    using (public.is_admin() or sales_id is null or sales_id = public.current_sales_id())
    with check (public.is_admin() or sales_id is null or sales_id = public.current_sales_id());
create policy "Enable delete for authenticated users only" on public.jobs for delete to authenticated using (true);

-- applications
create policy "Enable read access for authenticated users" on public.applications for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.applications for insert to authenticated with check (true);
create policy "Application update: administrator or working recruiter" on public.applications for update to authenticated
    using (public.can_work_vacancy(job_id)) with check (public.can_work_vacancy(job_id));
create policy "Application delete: administrator or working recruiter" on public.applications for delete to authenticated using (public.can_work_vacancy(job_id));

-- application_stage_changes
create policy "Enable read access for authenticated users" on public.application_stage_changes for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.application_stage_changes for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.application_stage_changes for update to authenticated using (true) with check (true);
create policy "Enable delete for authenticated users only" on public.application_stage_changes for delete to authenticated using (true);

-- interviews
create policy "Enable read access for authenticated users" on public.interviews for select to authenticated using (true);
create policy "Interview insert: administrator or working recruiter" on public.interviews for insert to authenticated
    with check (public.can_work_application(application_id));
create policy "Interview update: administrator or working recruiter" on public.interviews for update to authenticated
    using (public.can_work_application(application_id)) with check (public.can_work_application(application_id));
create policy "Interview delete: administrator or working recruiter" on public.interviews for delete to authenticated using (public.can_work_application(application_id));

-- offers
create policy "Enable read access for authenticated users" on public.offers for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.offers for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.offers for update to authenticated using (true) with check (true);
create policy "Enable delete for authenticated users only" on public.offers for delete to authenticated using (true);

-- placements
create policy "Enable read access for authenticated users" on public.placements for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.placements for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.placements for update to authenticated using (true) with check (true);
create policy "Enable delete for authenticated users only" on public.placements for delete to authenticated using (true);

-- Configuration (admin-only for writes)
create policy "Enable read for authenticated" on public.configuration for select to authenticated using (true);
create policy "Enable insert for admins" on public.configuration for insert to authenticated with check (public.is_admin());
create policy "Enable update for admins" on public.configuration for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Favicons excluded domains
create policy "Enable access for authenticated users only" on public.favicons_excluded_domains to authenticated using (true) with check (true);

-- recommendation_letters
create policy "Enable read access for authenticated users" on public.recommendation_letters for select to authenticated using (true);
create policy "Letter insert: administrator or working recruiter" on public.recommendation_letters for insert to authenticated with check (public.can_work_application(application_id));
create policy "Letter update: administrator or working recruiter" on public.recommendation_letters for update to authenticated
    using (public.can_work_application(application_id)) with check (public.can_work_application(application_id));
create policy "Letter delete: administrator or working recruiter" on public.recommendation_letters for delete to authenticated using (public.can_work_application(application_id));

-- unit_contact_points
create policy "Enable read access for authenticated users" on public.unit_contact_points for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.unit_contact_points for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.unit_contact_points for update to authenticated using (true) with check (true);
create policy "Enable delete for authenticated users only" on public.unit_contact_points for delete to authenticated using (true);

-- candidate_id_aliases (written by merge_contacts only)
create policy "Enable read access for authenticated users" on public.candidate_id_aliases for select to authenticated using (true);

-- audit_log (written by triggers and merge_contacts only, append-only)
create policy "Enable read access for authenticated users" on public.audit_log for select to authenticated using (true);
