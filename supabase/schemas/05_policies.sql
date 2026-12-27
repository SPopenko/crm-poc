--
-- Row Level Security
-- This file declares RLS policies for all tables.
--

-- Enable RLS on all tables
alter table public.units enable row level security;
alter table public.candidates enable row level security;
alter table public.candidate_notes enable row level security;
alter table public.staff enable row level security;
alter table public.tags enable row level security;
alter table public.tasks enable row level security;
alter table public.configuration enable row level security;
alter table public.favicons_excluded_domains enable row level security;
alter table public.user_invitations enable row level security;
-- Only the service role (postmark function) uses it
alter table public.inbound_email_receipts enable row level security;
-- No policies: only the service role (users function) and triggers use it
alter table public.auth_email_change_approvals enable row level security;
alter table public.pipelines enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.vacancies enable row level security;
alter table public.applications enable row level security;
alter table public.application_stage_changes enable row level security;
alter table public.interviews enable row level security;
alter table public.unit_contact_points enable row level security;
alter table public.recommendation_letters enable row level security;
alter table public.candidate_id_aliases enable row level security;
alter table public.audit_log enable row level security;
-- api_keys has no policy on purpose: only the service role (edge function) reads it
alter table public.api_keys enable row level security;

-- Units
create policy "Enable read access for authenticated users" on public.units for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.units for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.units for update to authenticated using (true) with check (true);
-- deleting a unit cascades to every vacancy, application and letter it owns
create policy "Unit delete: administrator" on public.units for delete to authenticated using ((select public.is_admin()));

-- Candidates
create policy "Enable read access for authenticated users" on public.candidates for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.candidates for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.candidates for update to authenticated using (true) with check (true);
-- deleting a candidate cascades to applications and letters of any vacancy
create policy "Candidate delete: administrator" on public.candidates for delete to authenticated using ((select public.is_admin()));

-- Candidate Notes
create policy "Enable read access for authenticated users" on public.candidate_notes for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.candidate_notes for insert to authenticated with check (true);
create policy "Candidate Notes Update policy" on public.candidate_notes for update to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
create policy "Candidate Notes Delete Policy" on public.candidate_notes for delete to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));

-- Staff
create policy "Enable read access for authenticated users" on public.staff for select to authenticated using (true);

-- Tags
create policy "Enable read access for authenticated users" on public.tags for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.tags for insert to authenticated with check (true);
create policy "Enable update for authenticated users only" on public.tags for update to authenticated using (true);
create policy "Enable delete for authenticated users only" on public.tags for delete to authenticated using (true);

-- Tasks
create policy "Enable read access for authenticated users" on public.tasks for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.tasks for insert to authenticated with check (true);
create policy "Task Update Policy" on public.tasks for update to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));
create policy "Task Delete Policy" on public.tasks for delete to authenticated
    using ((select public.is_admin()) or staff_id = (select public.current_staff_id()));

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

-- vacancies
create policy "Enable read access for authenticated users" on public.vacancies for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.vacancies for insert to authenticated
    with check ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()));
create policy "Vacancy update: administrator or working recruiter" on public.vacancies for update to authenticated
    using ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()))
    with check ((select public.is_admin()) or staff_id is null or staff_id = (select public.current_staff_id()));
-- a recruiter's delete must not cascade to applications, history and letters
create policy "Vacancy delete: administrator or working recruiter" on public.vacancies for delete to authenticated
    using ((select public.is_admin()) or (
        staff_id = (select public.current_staff_id())
        and status = 'active'
        and not exists (select 1 from public.applications a where a.vacancy_id = vacancies.id)
    ));

-- applications
create policy "Enable read access for authenticated users" on public.applications for select to authenticated using (true);
create policy "Application insert: administrator or working recruiter" on public.applications for insert to authenticated
    with check ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));
create policy "Application update: administrator or working recruiter" on public.applications for update to authenticated
    using ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id()) and j.status = 'active')) with check ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));
create policy "Application delete: administrator or working recruiter" on public.applications for delete to authenticated using ((select public.is_admin()) or vacancy_id in (
        select j.id from public.vacancies j where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));

-- application_stage_changes
create policy "Enable read access for authenticated users" on public.application_stage_changes for select to authenticated using (true);
-- the history is append-only: no update or delete policy
create policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));

-- interviews
create policy "Enable read access for authenticated users" on public.interviews for select to authenticated using (true);
create policy "Interview insert: administrator or working recruiter" on public.interviews for insert to authenticated
    with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));
create policy "Interview update: administrator or working recruiter" on public.interviews for update to authenticated
    using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active')) with check ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));
create policy "Interview delete: administrator or working recruiter" on public.interviews for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));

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
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));
-- an issued letter is never edited: there is no update policy
create policy "Letter delete: administrator or working recruiter" on public.recommendation_letters for delete to authenticated using ((select public.is_admin()) or application_id in (
        select a.id from public.applications a
            join public.vacancies j on j.id = a.vacancy_id
        where j.staff_id = (select public.current_staff_id()) and j.status = 'active'));

-- unit_contact_points
create policy "Enable read access for authenticated users" on public.unit_contact_points for select to authenticated using (true);
create policy "Enable insert for authenticated users only" on public.unit_contact_points for insert to authenticated with check (true);
-- changing a decision-maker changes their vacancies: not another recruiter's
create policy "Contact point update: no other recruiter's decision-maker" on public.unit_contact_points for update to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.vacancies j
        where j.decision_maker_id = unit_contact_points.id and j.staff_id <> (select public.current_staff_id())
    ))
    with check (true);
create policy "Contact point delete: no other recruiter's decision-maker" on public.unit_contact_points for delete to authenticated
    using ((select public.is_admin()) or not exists (
        select 1 from public.vacancies j
        where j.decision_maker_id = unit_contact_points.id and j.staff_id <> (select public.current_staff_id())
    ));

-- candidate_id_aliases (written by the merge_candidates edge function only)
create policy "Enable read access for authenticated users" on public.candidate_id_aliases for select to authenticated using (true);

-- audit_log (written by triggers and the merge_candidates edge function only, append-only)
-- everyone reads the change history of candidates, vacancies and applications;
-- creations, deletions, other records and identity fields are for administrators
create policy "Enable read access for authenticated users" on public.audit_log for select to authenticated
    using ((select public.is_admin()) or (
        entity in ('candidate', 'vacancy', 'application')
        and action in ('update', 'merge', 'assign')
        and coalesce(field, '') not in ('document_number', 'date_of_birth', 'intake', 'merged_candidate', 'merged_into')
        -- the history of a deleted candidate is for administrators only
        and (entity <> 'candidate' or exists (
            select 1 from public.candidates c where c.id = audit_log.entity_id))
    ));

-- No policies: only the service role reads it
alter table public.applicant_source_archive enable row level security;

-- No policies: only the service role (apply function) reads and writes it
alter table public.apply_throttle enable row level security;

-- A disabled account keeps a valid access token until it expires: restrictive
-- policies apply on top of every other policy. Add one for each new table.
create policy "Active account required" on public.units as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.candidates as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.candidate_notes as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.staff as restrictive for all to authenticated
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
create policy "Active account required" on public.inbound_email_receipts as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipelines as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipeline_stages as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.vacancies as restrictive for all to authenticated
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
