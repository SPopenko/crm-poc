--
-- Default privileges
-- Runs first: it takes away what Supabase would otherwise grant on every object
-- created afterwards. 06_grants.sql then grants what each role needs.
--

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon;
