-- Login role of the MCP server, which runs SQL written by AI assistants. It can
-- become `authenticated` (Row Level Security applies) and nothing else. It has
-- no password here: the function sets one derived from a secret it holds.
do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'mcp_authenticator') then
        create role mcp_authenticator login noinherit;
    end if;
end $$;

alter role mcp_authenticator connection limit 12;

grant authenticated to mcp_authenticator;
