-- Attachments are readable by signed-in users only, through expiring URLs.
-- Written by hand: `supabase db diff` does not track storage bucket rows.
update storage.buckets set public = false where id = 'attachments';
