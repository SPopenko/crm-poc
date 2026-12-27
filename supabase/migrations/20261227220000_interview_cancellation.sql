-- Future interviews are cancelled when an application is declined or its vacancy
-- is closed, and the task of an interview follows it. No existing row changes.

alter table public.tasks add column interview_id bigint;
alter table public.tasks
    add constraint tasks_interview_id_fkey foreign key (interview_id) references public.interviews(id) on delete set null;
create index tasks_interview_id_idx on public.tasks using btree (interview_id);

create or replace view public.interviews_summary with (security_invoker = on) as
select
    i.*,
    a.vacancy_id,
    a.candidate_id,
    j.staff_id as vacancy_staff_id,
    co.first_name,
    co.last_name,
    j.title as vacancy_title,
    c.name as unit_name,
    ps.kind as stage_kind,
    j.status as vacancy_status
from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.candidates co on co.id = a.candidate_id
    join public.vacancies j on j.id = a.vacancy_id
    left join public.units c on c.id = j.unit_id
    join public.pipeline_stages ps on ps.id = a.stage_id;

-- Cancelled interviews (docs/v1/design/flows.md §3). SECURITY DEFINER: row level
-- security would silently skip the interviews and tasks of other staff members.
CREATE OR REPLACE FUNCTION "public"."cancel_interviews_on_decline"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  if exists (select 1 from public.pipeline_stages s where s.id = new.stage_id and s.kind = 'declined') then
    update public.interviews set status = 'cancelled'
      where application_id = new.id and status = 'scheduled' and scheduled_at > now();
  end if;
  return null;
end;
$$;

CREATE OR REPLACE FUNCTION "public"."cancel_interviews_on_vacancy_close"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.interviews i set status = 'cancelled'
    from public.applications a
    where a.id = i.application_id and a.vacancy_id = new.id
      and i.status = 'scheduled' and i.scheduled_at > now();
  return null;
end;
$$;

-- The task of an interview follows it. An interview scheduled before tasks were
-- linked has its task matched by application and time.
CREATE OR REPLACE FUNCTION "public"."sync_interview_task"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  update public.tasks t set
    due_date = case when new.scheduled_at <> old.scheduled_at then new.scheduled_at else t.due_date end,
    done_date = case when new.status = 'cancelled' and old.status <> 'cancelled' then now() else t.done_date end
  where t.done_date is null and (
    t.interview_id = old.id
    or (t.interview_id is null and t.application_id = old.application_id
      and t.type = 'interview' and t.due_date = old.scheduled_at
      and not exists (select 1 from public.tasks linked where linked.interview_id = old.id))
  );
  return null;
end;
$$;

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

revoke all on function public.cancel_interviews_on_decline() from public, anon, authenticated;
grant execute on function public.cancel_interviews_on_decline() to service_role;
revoke all on function public.cancel_interviews_on_vacancy_close() from public, anon, authenticated;
grant execute on function public.cancel_interviews_on_vacancy_close() to service_role;
revoke all on function public.sync_interview_task() from public, anon, authenticated;
grant execute on function public.sync_interview_task() to service_role;
