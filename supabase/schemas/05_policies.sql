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
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.application_stage_changes enable row level security;
alter table public.interviews enable row level security;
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
-- deleting a unit cascades to every vacancy, application and letter it owns
create policy "Company delete: administrator" on public.companies for delete to authenticated using ((select public.is_admin()));

-- Contacts
create policy "Enable read access for authenticated users" on public.contacts for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.contacts for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.contacts for update to authenticated using (true) with check (true);
-- deleting a candidate cascades to applications and letters of any vacancy
create policy "Contact delete: administrator" on public.contacts for delete to authenticated using ((select public.is_admin()));

-- Contact Notes
create policy "Enable read access for authenticated users" on public.contact_notes for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.contact_notes for insert to authenticated with check (true);
create policy "Contact Notes Update policy" on public.contact_notes for update to authenticated
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
create policy "Contact Notes Delete Policy" on public.contact_notes for delete to authenticated
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));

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
create policy "Task Update Policy" on public.tasks for update to authenticated
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));
create policy "Task Delete Policy" on public.tasks for delete to authenticated
    using ((select public.is_admin()) or sales_id = (select public.current_sales_id()));

-- pipelines
create policy "Enable read access for authenticated users" on public.pipelines for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.pipelines for insert to authenticated with check ((select public.is_admin()));
create policy "Enable update for authenticated users only" on public.pipelines for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Enable delete for authenticated users only" on public.pipelines for delete to authenticated using ((select public.is_admin()));

-- pipeline_stages
create policy "Enable read access for authenticated users" on public.pipeline_stages for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.pipeline_stages for insert to authenticated with check ((select public.is_admin()));
create policy "Enable update for authenticated users only" on public.pipeline_stages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Enable delete for authenticated users only" on public.pipeline_stages for delete to authenticated using ((select public.is_admin()));

-- jobs
create policy "Enable read access for authenticated users" on public.jobs for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.jobs for insert to authenticated
    with check ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()));
create policy "Vacancy update: administrator or working recruiter" on public.jobs for update to authenticated
    using ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()))
    with check ((select public.is_admin()) or sales_id is null or sales_id = (select public.current_sales_id()));
-- a recruiter's delete must not cascade to applications, history and letters
create policy "Vacancy delete: administrator or working recruiter" on public.jobs for delete to authenticated
    using ((select public.is_admin()) or (
        sales_id = (select public.current_sales_id())
        and status = 'active'
        and not exists (select 1 from public.applications a where a.job_id = jobs.id)
    ));

-- applications
create policy "Enable read access for authenticated users" on public.applications for select to authenticated using (true);
create policy "Application insert: administrator or working recruiter" on public.applications for insert to authenticated
    with check ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));
create policy "Application update: administrator or working recruiter" on public.applications for update to authenticated
    using ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));
create policy "Application delete: administrator or working recruiter" on public.applications for delete to authenticated using ((select public.is_admin()) or job_id in (
        select j.id from public.jobs j where j.sales_id = (select public.current_sales_id())));

-- application_stage_changes
create policy "Enable read access for authenticated users" on public.application_stage_changes for select to authenticated using (true);
-- the history is append-only: no update or delete policy
create policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));

-- interviews
create policy "Enable read access for authenticated users" on public.interviews for select to authenticated using (true);
create policy "Interview insert: administrator or working recruiter" on public.interviews for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
create policy "Interview update: administrator or working recruiter" on public.interviews for update to authenticated
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
create policy "Interview delete: administrator or working recruiter" on public.interviews for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));

-- Configuration (admin-only for writes)
create policy "Enable read for authenticated" on public.configuration for select to authenticated using (true);
create policy "Enable insert for admins" on public.configuration for insert to authenticated with check ((select public.is_admin()));
create policy "Enable update for admins" on public.configuration for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Favicons excluded domains
create policy "Enable access for authenticated users only" on public.favicons_excluded_domains to authenticated using (true) with check (true);

-- recommendation_letters
create policy "Enable read access for authenticated users" on public.recommendation_letters for select to authenticated using (true);
create policy "Letter insert: administrator or working recruiter" on public.recommendation_letters for insert to authenticated with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
create policy "Letter update: administrator or working recruiter" on public.recommendation_letters for update to authenticated
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id()))) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));
create policy "Letter delete: administrator or working recruiter" on public.recommendation_letters for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.jobs j on j.id = a.job_id
        where j.sales_id = (select public.current_sales_id())));

-- unit_contact_points
create policy "Enable read access for authenticated users" on public.unit_contact_points for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.unit_contact_points for insert to authenticated with check (true);
-- changing a decision-maker changes their vacancies: not another recruiter's
create policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points for update to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> (select public.current_sales_id())
    ))
    with check (true);
create policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points for delete to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.jobs j
        where j.decision_maker_id = unit_contact_points.id and j.sales_id <> (select public.current_sales_id())
    ));

-- candidate_id_aliases (written by the merge_contacts edge function only)
create policy "Enable read access for authenticated users" on public.candidate_id_aliases for select to authenticated using (true);

-- audit_log (written by triggers and the merge_contacts edge function only, append-only)
-- everyone reads the change history of candidates, vacancies and applications;
-- creations, deletions, other records and identity fields are for administrators
create policy "Enable read access for authenticated users" on public.audit_log for select to authenticated
    using ((select public.is_admin()) or (
        entity in ('contact', 'job', 'application')
        and action in ('update', 'merge', 'assign')
        and coalesce(field, '') not in ('document_number', 'date_of_birth', 'intake', 'merged_contact', 'merged_into')
    ));

-- No policies: only the service role reads it
alter table public.applicant_source_archive enable row level security;

-- No policies: only the service role (apply function) reads and writes it
alter table public.apply_throttle enable row level security;

-- A disabled account keeps a valid access token until it expires: restrictive
-- policies apply on top of every other policy. Add one for each new table.
create policy "Active account required" on public.companies as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.contacts as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.contact_notes as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.sales as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.tags as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.tasks as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.configuration as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.favicons_excluded_domains as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.user_invitations as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipelines as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipeline_stages as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.jobs as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.applications as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.application_stage_changes as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.interviews as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.unit_contact_points as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.recommendation_letters as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.candidate_id_aliases as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.audit_log as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
