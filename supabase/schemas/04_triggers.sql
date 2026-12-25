--
-- Triggers
-- This file declares all triggers.
--

-- Auto-populate sales_id from current auth user on insert
create or replace trigger set_company_sales_id_trigger
    before insert on public.companies
    for each row execute function public.set_sales_id_default();

create or replace trigger set_contact_sales_id_trigger
    before insert on public.contacts
    for each row execute function public.set_sales_id_default();

create or replace trigger set_contact_notes_sales_id_trigger
    before insert or update on public.contact_notes
    for each row execute function public.enforce_author();

create or replace trigger set_task_sales_id_trigger
    before insert or update on public.tasks
    for each row execute function public.enforce_author();

create or replace trigger set_jobs_sales_id_trigger
    before insert on public.jobs
    for each row execute function public.set_sales_id_default();

create or replace trigger set_applications_sales_id_trigger
    before insert or update on public.applications
    for each row execute function public.enforce_author();

create or replace trigger set_application_stage_changes_sales_id_trigger
    before insert or update on public.application_stage_changes
    for each row execute function public.enforce_author();

create or replace trigger set_interviews_sales_id_trigger
    before insert or update on public.interviews
    for each row execute function public.enforce_author();

-- Auto-fetch company logo from website favicon on save
create or replace trigger company_saved
    before insert or update on public.companies
    for each row execute function public.handle_company_saved();

-- Lowercase contact emails before insert or update
create or replace trigger "10_lowercase_contact_emails"
    before insert or update on public.contacts
    for each row execute function public.lowercase_email_jsonb();

-- Update contact.last_seen when a contact note is created
create or replace trigger on_public_contact_notes_created_or_updated
    after insert on public.contact_notes
    for each row execute function public.handle_contact_note_created_or_updated();

-- Cleanup storage attachments when contact notes are updated or deleted
create or replace trigger on_contact_notes_attachments_updated_delete_note_attachments
    after update on public.contact_notes
    for each row
    when (old.attachments is distinct from new.attachments)
    execute function public.cleanup_note_attachments();

create or replace trigger on_contact_notes_deleted_delete_note_attachments
    after delete on public.contact_notes
    for each row execute function public.cleanup_note_attachments();

-- Cleanup the resume and picture of a candidate that is deleted or given new files
create or replace trigger on_contacts_files_updated_delete_files
    after update on public.contacts
    for each row
    when (old.resume is distinct from new.resume or old.avatar is distinct from new.avatar)
    execute function public.cleanup_contact_files();

create or replace trigger on_contacts_deleted_delete_files
    after delete on public.contacts
    for each row execute function public.cleanup_contact_files();

-- Remove a deleted tag from every contact that references it
create or replace trigger on_tag_deleted
    after delete on public.tags
    for each row execute function public.handle_tag_deleted();

-- Auth triggers: sync auth.users to public.sales
create or replace trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

create or replace trigger on_auth_user_updated
    after update on auth.users
    for each row execute function public.handle_update_user();

-- Issue the permanent candidate ID on insert and keep it unchanged afterwards
create or replace trigger "05_candidate_code"
    before insert or update on public.contacts
    for each row execute function public.handle_candidate_code();

-- Append-only audit log: creations, field-level changes and deletions
create or replace trigger audit_contacts_changes
    after insert or update or delete on public.contacts
    for each row execute function public.handle_audit_log('contact');

create or replace trigger audit_jobs_changes
    after insert or update or delete on public.jobs
    for each row execute function public.handle_audit_log('job');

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
    after insert or update or delete on public.contact_notes
    for each row execute function public.handle_audit_log('note');

create or replace trigger audit_companies_changes
    after insert or update or delete on public.companies
    for each row execute function public.handle_audit_log('unit');

create or replace trigger audit_stage_changes_deletes
    after delete on public.application_stage_changes
    for each row execute function public.handle_audit_log('stage_change');

create or replace trigger audit_sales_changes
    after update on public.sales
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

-- A Filled or Cancelled vacancy stays closed
create or replace trigger protect_closed_vacancy_trigger
    before update on public.jobs
    for each row execute function public.protect_closed_vacancy();

-- First of the before triggers: record ids come from the database
create or replace trigger "00_assign_record_id"
    before insert or update on public.application_stage_changes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.applications
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.companies
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.contact_notes
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.contacts
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.favicons_excluded_domains
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.interviews
    for each row execute function public.assign_record_id();
create or replace trigger "00_assign_record_id"
    before insert or update on public.jobs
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
