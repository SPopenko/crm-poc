--
-- Storage
-- This file declares storage bucket policies.
-- The bucket is private (migration 20261224130000): reading a file needs a
-- signed URL, which only the roles below can create.
--

create policy "Attachment read: signed-in user" on storage.objects for select to authenticated using (bucket_id = 'attachments');
create policy "Attachment upload: signed-in user" on storage.objects for insert to authenticated with check (bucket_id = 'attachments');
-- No delete policy: files are removed by the delete_note_attachments function
-- (service role), and only when no record uses them any more.
-- The bucket's size limit and allowed MIME types are set by migration.

-- Disabled accounts cannot sign, read or upload files
create policy "Active account required" on storage.objects as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));

-- Connected applications work through the MCP server only (09_api_guard.sql)
create policy "Connected applications cannot use storage" on storage.objects
    as restrictive for all to authenticated
    using ((select auth.jwt() ->> 'client_id') is null)
    with check ((select auth.jwt() ->> 'client_id') is null);
