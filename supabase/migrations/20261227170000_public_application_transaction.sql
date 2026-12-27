-- A submission of the public application form, in one transaction: the
-- candidate, the application and its first history row. The vacancy stays
-- locked until commit, so it cannot close while the rows are written. Returns
-- null, and writes nothing, when the vacancy is not open to the public.
create or replace function public.submit_public_application(
    p_vacancy_id bigint,
    p_candidate jsonb
) returns bigint
    language plpgsql
    set search_path to ''
    as $$
declare
  vacancy public.vacancies;
  entry public.pipeline_stages;
  entered public.candidates;
  new_candidate_id bigint;
  new_application_id bigint;
begin
  select * into vacancy from public.vacancies v
    where v.id = p_vacancy_id and v.status = 'active' and v.is_public
    for share;
  if not found then
    return null;
  end if;
  -- the same entry stage as add_candidates_to_vacancy
  select * into entry from public.pipeline_stages s
    where s.pipeline_id = vacancy.pipeline_id
    order by (s.kind <> 'in_progress'), s.position
    limit 1;
  if not found then
    raise exception 'This pipeline has no stage to add candidates to';
  end if;

  entered := jsonb_populate_record(null::public.candidates, p_candidate);
  insert into public.candidates (
    first_name, last_name, title, date_of_birth, citizenship, document_type,
    document_number, phone_jsonb, email_jsonb, source, consent_source,
    consent_legal_basis, consent_date, first_seen, last_seen, intake
  )
  values (
    entered.first_name, entered.last_name, entered.title, entered.date_of_birth,
    entered.citizenship, entered.document_type, entered.document_number,
    entered.phone_jsonb, entered.email_jsonb, entered.source, entered.consent_source,
    entered.consent_legal_basis, entered.consent_date, entered.first_seen,
    entered.last_seen, entered.intake
  )
  returning id into new_candidate_id;

  insert into public.applications (vacancy_id, candidate_id, stage_id, source, staff_id)
  values (vacancy.id, new_candidate_id, entry.id, entered.source, vacancy.staff_id)
  returning id into new_application_id;

  insert into public.application_stage_changes (application_id, to_stage_id, to_stage_name)
  values (new_application_id, entry.id, entry.name);

  return new_application_id;
end;
$$;

revoke all on function public.submit_public_application(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.submit_public_application(bigint, jsonb) to service_role;
