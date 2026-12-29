CREATE OR REPLACE FUNCTION "public"."stamp_submission"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  is_submitted boolean;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  is_submitted := exists (
    select 1 from public.pipeline_stages s where s.id = new.stage_id and s.kind in ('interview', 'recommended')
  );
  if tg_op = 'INSERT' then
    if not public.is_admin() then
      new.submitted_at := null;
      new.submitted_by := null;
    end if;
  elsif not public.is_admin() then
    new.submitted_at := old.submitted_at;
    new.submitted_by := old.submitted_by;
  end if;
  -- the first entry into an interview or recommended stage is the submission;
  -- only an entry counts, not a later edit of the card such as a reorder
  -- (see adr/ADR-0302-submission-starts-on-recommendation.md)
  if is_submitted and new.submitted_at is null
    and (tg_op = 'INSERT' or new.stage_id is distinct from old.stage_id) then
    new.submitted_at := now();
    new.submitted_by := public.current_staff_id();
  end if;
  return new;
end;
$$;
