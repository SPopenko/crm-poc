-- Deleting a candidate cascades to applications and letters of any vacancy
drop policy "Contact Delete Policy" on public.contacts;
create policy "Contact delete: administrator" on public.contacts for delete to authenticated using (public.is_admin());

-- Only the working recruiter or an administrator adds candidates to a vacancy
drop policy "Enable insert for authenticated users only" on public.applications;
create policy "Application insert: administrator or working recruiter" on public.applications for insert to authenticated
    with check (public.can_work_vacancy(job_id));

-- The stage history is append-only
drop policy "Enable insert for authenticated users only" on public.application_stage_changes;
drop policy "Enable update for authenticated users only" on public.application_stage_changes;
drop policy "Enable delete for authenticated users only" on public.application_stage_changes;
create policy "Stage change insert: administrator or working recruiter" on public.application_stage_changes for insert to authenticated
    with check (public.can_work_application(application_id));

-- Helpers reachable through the API are for signed-in users only
revoke all on function public.get_avatar_for_email(text) from public, anon;
revoke all on function public.get_domain_favicon(text) from public, anon;
revoke all on function public.issue_candidate_code(text) from public, anon;
grant execute on function public.get_avatar_for_email(text) to authenticated, service_role;
grant execute on function public.get_domain_favicon(text) to authenticated, service_role;
grant execute on function public.issue_candidate_code(text) to authenticated, service_role;
revoke all on sequence public.candidate_ua_seq from anon;
revoke all on sequence public.candidate_fn_seq from anon;

-- No third-party avatar lookup for what an applicant typed into the public form
CREATE OR REPLACE FUNCTION "public"."handle_contact_saved"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$declare contact_avatar text;
declare emails_length int8;
declare item jsonb;

begin
    if new.avatar is not null then
        return new;
    end if;

    -- No third-party lookup for what an applicant typed into the public form
    if new.intake is not null then
        return new;
    end if;

    if tg_op = 'UPDATE' and new.email_jsonb is not distinct from old.email_jsonb then
        return new;
    end if;

    select coalesce(jsonb_array_length(new.email_jsonb), 0) into emails_length;

    if emails_length = 0 then
        return new;
    end if;

    for item in select jsonb_array_elements(new.email_jsonb)
    loop
        select public.get_avatar_for_email(item->>'email') into contact_avatar;
        if (contact_avatar is not null) then
            exit;
        end if;
    end loop;

    if contact_avatar is null then
        return new;
    end if;

    new.avatar = concat('{"src":"', contact_avatar, '"}');
    return new;
end;$$;
