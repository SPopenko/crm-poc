--
-- Grants
-- This file declares all grants and default privileges for the public schema.
--

-- Schema usage
grant usage on schema public to postgres;
grant usage on schema public to anon;
grant usage on schema public to authenticated;
grant usage on schema public to service_role;

-- Function grants
-- Signed-out callers may run nothing. Signed-in users may run only what the
-- policies, views and their own writes call; trigger functions need no grant.
revoke all on function public.can_work_application(bigint) from public, anon;
grant execute on function public.can_work_application(bigint) to authenticated, service_role;
revoke all on function public.can_work_vacancy(bigint) from public, anon;
grant execute on function public.can_work_vacancy(bigint) to authenticated, service_role;
revoke all on function public.current_staff_id() from public, anon;
grant execute on function public.current_staff_id() to authenticated, service_role;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;
revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated, service_role;
revoke all on function public.get_domain_favicon(text) from public, anon;
grant execute on function public.get_domain_favicon(text) to authenticated, service_role;
revoke all on function public.candidate_check_char(text, bigint) from public, anon, authenticated;
grant execute on function public.candidate_check_char(text, bigint) to service_role;
revoke all on function public.issue_candidate_code(text) from public, anon, authenticated;
grant execute on function public.issue_candidate_code(text) to service_role;
revoke all on function public.cleanup_note_attachments() from public, anon, authenticated;
grant execute on function public.cleanup_note_attachments() to service_role;
revoke all on function public.enforce_author() from public, anon, authenticated;
grant execute on function public.enforce_author() to service_role;
revoke all on function public.get_note_attachments_function_url() from public, anon, authenticated;
grant execute on function public.get_note_attachments_function_url() to service_role;
revoke all on function public.get_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.get_user_id_by_email(text) to service_role;
revoke all on function public.handle_audit_log() from public, anon, authenticated;
grant execute on function public.handle_audit_log() to service_role;
revoke all on function public.handle_audit_log_immutable() from public, anon, authenticated;
grant execute on function public.handle_audit_log_immutable() to service_role;
revoke all on function public.handle_candidate_code() from public, anon, authenticated;
grant execute on function public.handle_candidate_code() to service_role;
revoke all on function public.handle_unit_saved() from public, anon, authenticated;
grant execute on function public.handle_unit_saved() to service_role;
revoke all on function public.handle_candidate_note_created_or_updated() from public, anon, authenticated;
grant execute on function public.handle_candidate_note_created_or_updated() to service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;
revoke all on function public.handle_tag_deleted() from public, anon, authenticated;
grant execute on function public.handle_tag_deleted() to service_role;
revoke all on function public.handle_update_user() from public, anon, authenticated;
grant execute on function public.handle_update_user() to service_role;
revoke all on function public.lowercase_email_jsonb() from public, anon, authenticated;
grant execute on function public.lowercase_email_jsonb() to service_role;
revoke all on function public.protect_closed_vacancy() from public, anon, authenticated;
grant execute on function public.protect_closed_vacancy() to service_role;
revoke all on function public.set_staff_id_default() from public, anon, authenticated;
grant execute on function public.set_staff_id_default() to service_role;
revoke all on function public.stamp_letter() from public, anon, authenticated;
grant execute on function public.stamp_letter() to service_role;
revoke all on function public.stamp_stage_change() from public, anon, authenticated;
grant execute on function public.stamp_stage_change() to service_role;
revoke all on function public.stamp_submission() from public, anon, authenticated;
grant execute on function public.stamp_submission() to service_role;

revoke all on function public.assign_record_id() from public, anon, authenticated;
grant execute on function public.assign_record_id() to service_role;
revoke all on function public.cancel_interviews_on_decline() from public, anon, authenticated;
grant execute on function public.cancel_interviews_on_decline() to service_role;
revoke all on function public.cancel_interviews_on_vacancy_close() from public, anon, authenticated;
grant execute on function public.cancel_interviews_on_vacancy_close() to service_role;
revoke all on function public.sync_interview_task() from public, anon, authenticated;
grant execute on function public.sync_interview_task() to service_role;

-- Table grants
grant all on table public.units to authenticated;
grant all on table public.units to service_role;

grant all on table public.candidates to authenticated;
grant all on table public.candidates to service_role;

grant all on table public.candidate_notes to authenticated;
grant all on table public.candidate_notes to service_role;

grant all on table public.staff to authenticated;
grant all on table public.staff to service_role;

grant all on table public.tags to authenticated;
grant all on table public.tags to service_role;

grant all on table public.tasks to authenticated;
grant all on table public.tasks to service_role;

grant all on table public.configuration to authenticated;
grant all on table public.configuration to service_role;

grant all on table public.favicons_excluded_domains to authenticated;
grant all on table public.favicons_excluded_domains to service_role;

revoke all on table public.user_invitations from anon, authenticated;
grant all on table public.user_invitations to service_role;
revoke all on table public.inbound_email_receipts from anon, authenticated;
grant all on table public.inbound_email_receipts to service_role;
revoke all on table public.auth_email_change_approvals from anon, authenticated;
grant all on table public.auth_email_change_approvals to service_role;

-- View grants
grant all on table public.activity_log to authenticated;
grant all on table public.activity_log to service_role;

grant all on table public.units_summary to authenticated;
grant all on table public.units_summary to service_role;

grant all on table public.pipelines to authenticated;
grant all on table public.pipelines to service_role;

grant all on table public.pipeline_stages to authenticated;
grant all on table public.pipeline_stages to service_role;

grant all on table public.vacancies to authenticated;
grant all on table public.vacancies to service_role;

grant all on table public.applications to authenticated;
grant all on table public.applications to service_role;

grant all on table public.application_stage_changes to authenticated;
grant all on table public.application_stage_changes to service_role;

grant all on table public.interviews to authenticated;
grant all on table public.interviews to service_role;

revoke all on table public.recommendation_letters from authenticated;
grant select, insert, delete on table public.recommendation_letters to authenticated;
grant all on table public.recommendation_letters to service_role;

grant all on table public.unit_contact_points to authenticated;
grant all on table public.unit_contact_points to service_role;

grant all on table public.candidate_id_aliases to authenticated;
grant all on table public.candidate_id_aliases to service_role;

revoke all on table public.audit_log from anon;
revoke all on table public.audit_log from authenticated;
grant select on table public.audit_log to authenticated;
grant select, insert on table public.audit_log to service_role;

grant all on table public.vacancies_summary to authenticated;
grant all on table public.vacancies_summary to service_role;

grant all on table public.applications_summary to authenticated;
grant all on table public.applications_summary to service_role;

grant all on table public.submissions to authenticated;
grant all on table public.submissions to service_role;

grant all on table public.interviews_summary to authenticated;
grant all on table public.interviews_summary to service_role;
grant all on table public.recommendation_letters_summary to authenticated;
grant all on table public.recommendation_letters_summary to service_role;

-- Rate limit of the public application form: the apply function only
revoke all on table public.apply_throttle from anon, authenticated;
grant all on table public.apply_throttle to service_role;
revoke all on function public.claim_apply_slot(text, text, bigint, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_apply_slot(text, text, bigint, integer, integer, integer, integer) to service_role;
revoke all on function public.submit_public_application(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.submit_public_application(bigint, jsonb) to service_role;

grant all on table public.candidates_summary to authenticated;
grant all on table public.candidates_summary to service_role;

grant select on table public.init_state to anon;
grant all on table public.init_state to authenticated;
grant all on table public.init_state to service_role;

-- Sequence grants
-- Identity columns need none: signed-in users cannot read or move a sequence
revoke all on sequence public.recommendation_letters_id_seq from anon, authenticated;
grant all on sequence public.recommendation_letters_id_seq to service_role;
revoke all on sequence public.unit_contact_points_id_seq from anon, authenticated;
grant all on sequence public.unit_contact_points_id_seq to service_role;
revoke all on sequence public.audit_log_id_seq from anon, authenticated;
grant all on sequence public.audit_log_id_seq to service_role;
revoke all on sequence public.candidate_ua_seq from anon, authenticated;
grant all on sequence public.candidate_ua_seq to service_role;
revoke all on sequence public.candidate_fn_seq from anon, authenticated;
grant all on sequence public.candidate_fn_seq to service_role;
revoke all on sequence public.units_id_seq from anon, authenticated;
grant all on sequence public.units_id_seq to service_role;
revoke all on sequence public."candidateNotes_id_seq" from anon, authenticated;
grant all on sequence public."candidateNotes_id_seq" to service_role;
revoke all on sequence public.candidates_id_seq from anon, authenticated;
grant all on sequence public.candidates_id_seq to service_role;
revoke all on sequence public.favicons_excluded_domains_id_seq from anon, authenticated;
grant all on sequence public.favicons_excluded_domains_id_seq to service_role;
revoke all on sequence public.staff_id_seq from anon, authenticated;
grant all on sequence public.staff_id_seq to service_role;
revoke all on sequence public.tags_id_seq from anon, authenticated;
grant all on sequence public.tags_id_seq to service_role;
revoke all on sequence public.tasks_id_seq from anon, authenticated;
grant all on sequence public.tasks_id_seq to service_role;
revoke all on sequence public.pipelines_id_seq from anon, authenticated;
grant all on sequence public.pipelines_id_seq to service_role;
revoke all on sequence public.pipeline_stages_id_seq from anon, authenticated;
grant all on sequence public.pipeline_stages_id_seq to service_role;
revoke all on sequence public.vacancies_id_seq from anon, authenticated;
grant all on sequence public.vacancies_id_seq to service_role;
revoke all on sequence public.applications_id_seq from anon, authenticated;
grant all on sequence public.applications_id_seq to service_role;
revoke all on sequence public.application_stage_changes_id_seq from anon, authenticated;
grant all on sequence public.application_stage_changes_id_seq to service_role;
revoke all on sequence public.interviews_id_seq from anon, authenticated;
grant all on sequence public.interviews_id_seq to service_role;

-- api_keys: service role only (the public vacancies edge function)
revoke all on table public.api_keys from anon, authenticated;
grant all on table public.api_keys to service_role;
revoke all on function public.create_api_key(text) from public, anon;
grant execute on function public.create_api_key(text) to authenticated, service_role;

-- Every new table, view, sequence or function must declare its grants explicitly
-- in the migration that creates it (see also 00_default_privileges.sql).

revoke all on table public.applicant_source_archive from anon, authenticated;
grant all on table public.applicant_source_archive to service_role;

revoke all on function public.request_attachments_cleanup(jsonb) from public, anon, authenticated;
grant execute on function public.request_attachments_cleanup(jsonb) to service_role;
revoke all on function public.cleanup_candidate_files() from public, anon, authenticated;
grant execute on function public.cleanup_candidate_files() to service_role;

revoke all on function public.move_application(bigint, bigint, integer, text, text, text) from public, anon;
grant execute on function public.move_application(bigint, bigint, integer, text, text, text) to authenticated, service_role;
revoke all on function public.add_candidates_to_vacancy(bigint, bigint[], text) from public, anon;
grant execute on function public.add_candidates_to_vacancy(bigint, bigint[], text) to authenticated, service_role;
revoke all on function public.close_vacancy(bigint, text, text, boolean, text) from public, anon;
grant execute on function public.close_vacancy(bigint, text, text, boolean, text) to authenticated, service_role;
revoke all on function public.replace_pipeline_stage(bigint, bigint) from public, anon;
grant execute on function public.replace_pipeline_stage(bigint, bigint) to authenticated, service_role;
revoke all on function public.check_letter_number_unused() from public, anon, authenticated;
grant execute on function public.check_letter_number_unused() to service_role;
revoke all on function public.deleted_letter_numbers() from public, anon;
grant execute on function public.deleted_letter_numbers() to authenticated, service_role;
revoke all on function public.next_letter_number(text, integer) from public, anon;
grant execute on function public.next_letter_number(text, integer) to authenticated, service_role;
revoke all on function public.issue_recommendation_letter(bigint, bigint, date, text, text, text, text, text, text, boolean, boolean, text, text) from public, anon;
grant execute on function public.issue_recommendation_letter(bigint, bigint, date, text, text, text, text, text, text, boolean, boolean, text, text) to authenticated, service_role;
revoke all on function public.reorder_applications(bigint[], integer[]) from public, anon;
grant execute on function public.reorder_applications(bigint[], integer[]) to authenticated, service_role;
revoke all on table public.pipeline_stage_counts from anon, authenticated;
grant select on table public.pipeline_stage_counts to authenticated;
grant all on table public.pipeline_stage_counts to service_role;
revoke all on table public.candidate_skills from anon, authenticated;
grant select on table public.candidate_skills to authenticated;
grant all on table public.candidate_skills to service_role;

-- retention purge: the function itself lets only administrators through
revoke all on function public.purge_expired_personal_data(boolean) from public;
revoke all on function public.purge_expired_personal_data(boolean) from anon;
grant execute on function public.purge_expired_personal_data(boolean) to authenticated;
grant execute on function public.purge_expired_personal_data(boolean) to service_role;
revoke all on function public.guard_auth_email_change() from public, anon, authenticated;
grant execute on function public.guard_auth_email_change() to service_role;
revoke all on function public.set_staff_access(uuid, uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.set_staff_access(uuid, uuid, boolean, boolean) to service_role;
