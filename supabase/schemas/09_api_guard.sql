--
-- API guard
-- An application a user approved (its token carries client_id) works with the
-- CRM through the MCP server only, not through the REST API or Storage with the
-- user's full session rights. The app's own sessions carry no client_id.
-- The matching Storage policy is in 07_storage.sql.
--

-- Kept outside `public` so that changes to grants on API functions cannot stop
-- every request.
create schema if not exists api_guard;
grant usage on schema api_guard to anon, authenticated, service_role;

create or replace function api_guard.reject_connected_apps() returns void
    language plpgsql
    set search_path = ''
    as $$
begin
    if coalesce(current_setting('request.jwt.claims', true), '') <> ''
        and current_setting('request.jwt.claims', true)::jsonb ->> 'client_id' is not null then
        raise insufficient_privilege
            using message = 'Connected applications can only use the MCP server';
    end if;
end;
$$;

grant execute on function api_guard.reject_connected_apps() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'api_guard.reject_connected_apps';
notify pgrst, 'reload config';
