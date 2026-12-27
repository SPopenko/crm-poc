CREATE OR REPLACE FUNCTION "public"."cleanup_staff_files"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  perform public.request_attachments_cleanup(jsonb_build_array(old.avatar));
  return new;
end;
$$;

revoke all on function public.cleanup_staff_files() from public, anon, authenticated;
grant execute on function public.cleanup_staff_files() to service_role;

-- Cleanup a replaced or removed staff picture. An embedded data: picture has no
-- file, and is too large to send
create or replace trigger on_staff_avatar_updated_delete_file
    after update on public.staff
    for each row
    when (old.avatar is distinct from new.avatar and old.avatar is not null and coalesce(old.avatar ->> 'src', '') not like 'data:%')
    execute function public.cleanup_staff_files();
