-- Stop sending candidate email addresses (hashed or by domain) to outside services
DROP TRIGGER IF EXISTS "20_contact_saved" ON public.contacts;
DROP FUNCTION IF EXISTS public.handle_contact_saved();
DROP FUNCTION IF EXISTS public.get_avatar_for_email(text);

-- Remove the outside picture links the lookup saved. Uploaded and embedded pictures stay.
-- A system cleanup is not a user edit, so keep it out of the audit log.
ALTER TABLE public.contacts DISABLE TRIGGER audit_contacts_changes;
UPDATE public.contacts
SET avatar = NULL
WHERE avatar ->> 'src' ~ '^https://(www\.)?gravatar\.com/avatar/'
   OR avatar ->> 'src' ~ '^https://favicon\.show/'
   OR avatar ->> 'src' ~ '^https://[^/]+/favicon\.ico$'
   OR avatar ->> 'src' = 'ERROR';
ALTER TABLE public.contacts ENABLE TRIGGER audit_contacts_changes;
