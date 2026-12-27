--
-- Triggers
-- This file declares all triggers.
--

-- Auto-populate staff_id from current auth user on insert
create or replace trigger set_unit_staff_id_trigger
    before insert on public.units
    for each row execute function public.set_staff_id_default();

create or replace trigger set_candidate_staff_id_trigger
    before insert on public.candidates
    for each row execute function public.set_staff_id_default();

create or replace trigger set_candidate_notes_staff_id_trigger
    before insert or update on public.candidate_notes
    for each row execute function public.enforce_author();

create or replace trigger set_task_staff_id_trigger
    before insert or update on public.tasks
    for each row execute function public.enforce_author();

create or replace trigger set_applications_staff_id_trigger
    before insert or update on public.applications
    for each row execute function public.enforce_author();

create or replace trigger set_application_stage_changes_staff_id_trigger
    before insert or update on public.application_stage_changes
    for each row execute function public.enforce_author();

create or replace trigger set_interviews_staff_id_trigger
    before insert or update on public.interviews
    for each row execute function public.enforce_author();

-- Auto-fetch unit logo from website favicon on save
create or replace trigger unit_saved
    before insert or update on public.units
    for each row execute function public.handle_unit_saved();

-- Lowercase candidate emails before insert or update
create or replace trigger "10_lowercase_candidate_emails"
    before insert or update on public.candidates
    for each row execute function public.lowercase_email_jsonb();

-- Update candidate.last_seen when a candidate note is created
create or replace trigger on_public_candidate_notes_created_or_updated
    after insert on public.candidate_notes
    for each row execute function public.handle_candidate_note_created_or_updated();

-- Cleanup storage attachments when candidate notes are updated or deleted
create or replace trigger on_candidate_notes_attachments_updated_delete_note_attachments
    after update on public.candidate_notes
    for each row
    when (old.attachments is distinct from new.attachments)
    execute function public.cleanup_note_attachments();

create or replace trigger on_candidate_notes_deleted_delete_note_attachments
    after delete on public.candidate_notes
    for each row execute function public.cleanup_note_attachments();

-- Cleanup the resume and picture of a candidate that is deleted or given new files
create or replace trigger on_candidates_files_updated_delete_files
    after update on public.candidates
    for each row
    when (old.resume is distinct from new.resume or old.avatar is distinct from new.avatar)
    execute function public.cleanup_candidate_files();

create or replace trigger on_candidates_deleted_delete_files
    after delete on public.candidates
    for each row execute function public.cleanup_candidate_files();

-- Remove a deleted tag from every candidate that references it
create or replace trigger on_tag_deleted
    after delete on public.tags
    for each row execute function public.handle_tag_deleted();

-- Auth triggers: sync auth.users to public.staff
create or replace trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

create or replace trigger guard_auth_email_change_trigger
    before update on auth.users
    for each row
    -- a pending change (email_change) counts too
    when (old.email is distinct from new.email
        or (coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change))
    execute function public.guard_auth_email_change();

create or replace trigger on_auth_user_updated
    after update on auth.users
    for each row execute function public.handle_update_user();

-- Issue the permanent candidate ID on insert and keep it unchanged afterwards
create or replace trigger "05_candidate_code"
    before insert or update on public.candidates
    for each row execute function public.handle_candidate_code();

-- Append-only audit log: creations, field-level changes and deletions
create or replace trigger audit_candidates_changes
    after insert or update or delete on public.candidates
    for each row execute function public.handle_audit_log('candidate');

create or replace trigger audit_vacancies_changes
    after insert or update or delete on public.vacancies
    for each row execute function public.handle_audit_log('vacancy');

create or replace trigger audit_applications_changes
    after insert or update or delete on public.applications
    for each row execute function public.handle_audit_log('application');

create or replace trigger audit_interviews_changes
    after insert or update or delete on public.interviews
    for each row execute function public.handle_audit_log('interview');

create or replace trigger audit_letters_changes
    after insert or update or delete on public.recommendation_letters
    for each row execute function public.handle_audit_log('letter');

create or replace trigger audit_notes_changes
    after insert or update or delete on public.candidate_notes
    for each row execute function public.handle_audit_log('note');

create or replace trigger audit_units_changes
    after insert or update or delete on public.units
    for each row execute function public.handle_audit_log('unit');

create or replace trigger audit_stage_changes_deletes
    after delete on public.application_stage_changes
    for each row execute function public.handle_audit_log('stage_change');

create or replace trigger audit_staff_changes
    after update on public.staff
    for each row execute function public.handle_audit_log('recruiter', 'administrator,disabled,email');

create or replace trigger audit_log_no_update_or_delete
    before update or delete on public.audit_log
    for each row execute function public.handle_audit_log_immutable();

-- Stamps the database sets itself, whatever the client sends
create or replace trigger stamp_stage_change_trigger
    before insert on public.application_stage_changes
    for each row execute function public.stamp_stage_change();

create or replace trigger stamp_submission_trigger
    before insert or update on public.applications
    for each row execute function public.stamp_submission();

create or replace trigger stamp_letter_trigger
    before insert or update on public.recommendation_letters
    for each row execute function public.stamp_letter();

-- The number of a deleted letter is never used again, whoever inserts
create or replace trigger check_letter_number_trigger
    after insert on public.recommendation_letters
    for each row execute function public.check_letter_number_unused();

-- A Filled or Cancelled vacancy stays closed
create or replace trigger protect_closed_vacancy_trigger
    before update on public.vacancies
    for each row execute function public.protect_closed_vacancy();

-- First of the before triggers: record ids come from the database
create or replace trigger "00_assign_record_id"
    before insert or update on public.application_stage_changes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.applications
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.units
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.candidate_notes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.candidates
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.favicons_excluded_domains
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.interviews
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.vacancies
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.pipeline_stages
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.pipelines
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.recommendation_letters
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.tags
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.tasks
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.unit_contact_points
    for each row execute function public.assign_record_id();

-- A declined application or a closed vacancy cancels its future interviews, and
-- the task of an interview follows it
create or replace trigger cancel_interviews_on_decline_trigger
    after update of stage_id on public.applications
    for each row when (new.stage_id is distinct from old.stage_id)
    execute function public.cancel_interviews_on_decline();

create or replace trigger cancel_interviews_on_vacancy_close_trigger
    after update of status on public.vacancies
    for each row when (old.status = 'active' and new.status <> 'active')
    execute function public.cancel_interviews_on_vacancy_close();

create or replace trigger sync_interview_task_trigger
    after update of status, scheduled_at on public.interviews
    for each row when (new.status is distinct from old.status or new.scheduled_at is distinct from old.scheduled_at)
    execute function public.sync_interview_task();
