-- Admin-run retention purge (BR-M4). Nothing is erased by this migration.
CREATE OR REPLACE FUNCTION "public"."handle_audit_log_immutable"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  -- One exception: the retention purge blanks personal values. It never removes
  -- a row or changes who did what and when.
  if tg_op = 'UPDATE' and current_user = 'postgres'
      and current_setting('app.retention_purge', true) = 'on'
      and (to_jsonb(new) - 'old_value' - 'new_value') = (to_jsonb(old) - 'old_value' - 'new_value') then
    return new;
  end if;
  raise exception 'audit_log is append-only';
end;
$$;

-- Retention (BR-M4): run by an administrator, never automatically. 12 months
-- after a candidate's last closed application, erases the identity document
-- number and birth date, those values in the audit log, and the text of the
-- candidate's deleted letters. With p_dry_run it only counts.
create or replace function public.purge_expired_personal_data(p_dry_run boolean default true)
    returns jsonb
    language plpgsql
    security definer
    set search_path to ''
    as $$
declare
  cutoff constant timestamptz := now() - interval '12 months';
  identity constant text[] := array['document_number', 'date_of_birth'];
  expired bigint[];
  cleared bigint[];
  log_ids bigint[];
  letter_ids bigint[];
begin
  -- a connected application (its token carries client_id) may not erase data
  if not public.is_admin() or (auth.jwt() ->> 'client_id') is not null then
    raise exception 'Only an administrator can purge personal data' using errcode = '42501';
  end if;

  select coalesce(array_agg(ended.contact_id), '{}') into expired
  from (
    select a.contact_id
    from public.applications a
      join public.pipeline_stages s on s.id = a.stage_id
      join public.jobs j on j.id = a.job_id
    group by a.contact_id
    having bool_and(s.kind in ('recommended', 'declined') or j.status <> 'active')
      and max(case when s.kind in ('recommended', 'declined') then a.stage_entered_at
                   else coalesce(j.closed_at::timestamptz, now()) end) < cutoff
  ) ended;

  select coalesce(array_agg(c.id), '{}') into cleared
  from public.contacts c
  where c.id = any (expired) and (c.document_number is not null or c.date_of_birth is not null);

  -- Log rows holding personal values, with the candidate who holds them now (a
  -- merged record's rows follow the surviving one). Without applications the
  -- age of the row counts.
  with found as (
    select l.id, l.entity, l.created_at,
      case when l.entity = 'letter' then (l.old_value ->> 'contact_id')::bigint else l.entity_id end as contact_id
    from public.audit_log l
    where (l.entity = 'letter' and l.action = 'delete' and l.old_value ? 'body')
      or (l.entity = 'contact' and (
        (l.field = any (identity) and (l.old_value is not null or l.new_value is not null))
        or l.old_value ?| identity
        or l.new_value ?| identity))
  ), held as (
    select f.*, coalesce((
      select al.contact_id
      from public.audit_log m
        join public.candidate_id_aliases al on al.alias_code = m.old_value #>> '{}'
      where m.entity = 'contact' and m.field = 'merged_into' and m.entity_id = f.contact_id
      limit 1
    ), f.contact_id) as holder
    from found f
  ), due as (
    select h.id, h.entity, h.holder
    from held h
    where h.holder = any (expired)
      or (h.created_at < cutoff
        and not exists (select 1 from public.applications a where a.contact_id = h.holder))
  )
  select
    coalesce(array_agg(d.id) filter (where d.entity = 'contact'), '{}'),
    coalesce(array_agg(d.id) filter (where d.entity = 'letter'), '{}')
    into log_ids, letter_ids
  from due d;

  if not p_dry_run then
    update public.contacts set document_number = null, date_of_birth = null
    where id = any (cleared);

    perform set_config('app.retention_purge', 'on', true);
    update public.audit_log set
      old_value = case
        when field = any (identity) then null
        when jsonb_typeof(old_value) = 'object' then old_value - identity
        else old_value end,
      new_value = case
        when field = any (identity) then null
        when jsonb_typeof(new_value) = 'object' then new_value - identity
        else new_value end
    where id = any (log_ids);
    update public.audit_log set old_value = jsonb_build_object(
      'id', old_value -> 'id',
      'contact_id', old_value -> 'contact_id',
      'application_id', old_value -> 'application_id',
      'job_id', old_value -> 'job_id',
      'letter_number', old_value -> 'letter_number',
      'issued_at', old_value -> 'issued_at',
      'purged', true)
    where id = any (letter_ids);
    perform set_config('app.retention_purge', 'off', true);
  end if;

  return jsonb_build_object(
    'candidates', cardinality(cleared),
    'logEntries', cardinality(log_ids),
    'letters', cardinality(letter_ids));
end;
$$;

revoke all on function public.purge_expired_personal_data(boolean) from public;
revoke all on function public.purge_expired_personal_data(boolean) from anon;
grant execute on function public.purge_expired_personal_data(boolean) to authenticated;
grant execute on function public.purge_expired_personal_data(boolean) to service_role;
