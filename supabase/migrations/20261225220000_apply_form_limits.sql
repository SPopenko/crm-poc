-- Public application form: layered hourly limits (sender, network, vacancy, all)
alter table public.apply_throttle add column network_hash text;
alter table public.apply_throttle add column vacancy_id bigint;

drop function if exists public.claim_apply_slot(text, integer, integer);

CREATE OR REPLACE FUNCTION "public"."claim_apply_slot"("p_source_hash" "text", "p_network_hash" "text", "p_vacancy_id" bigint, "p_max_per_source" integer, "p_max_per_network" integer, "p_max_per_vacancy" integer, "p_max_total" integer) RETURNS bigint
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
    slot bigint;
begin
    -- Count and insert as one step, so parallel requests cannot all pass
    perform pg_advisory_xact_lock(hashtext('apply_throttle'));

    delete from public.apply_throttle where received_at < now() - interval '1 hour';

    if (select count(*) from public.apply_throttle where source_hash = p_source_hash) >= p_max_per_source
        or (select count(*) from public.apply_throttle where network_hash = p_network_hash) >= p_max_per_network
        or (select count(*) from public.apply_throttle where vacancy_id = p_vacancy_id) >= p_max_per_vacancy
        or (select count(*) from public.apply_throttle) >= p_max_total then
        return null;
    end if;

    insert into public.apply_throttle (source_hash, network_hash, vacancy_id)
        values (p_source_hash, p_network_hash, p_vacancy_id)
        returning id into slot;
    return slot;
end;
$$;

revoke all on function public.claim_apply_slot(text, text, bigint, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_apply_slot(text, text, bigint, integer, integer, integer, integer) to service_role;
