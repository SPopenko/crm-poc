-- The public form stored the label of its source instead of the configured
-- value, so the source filter missed these rows.
update public.contacts set source = 'public-form' where source = 'Public form';
update public.contacts set intake = jsonb_set(intake, '{source}', '"public-form"')
    where intake ->> 'source' = 'Public form';
update public.applications set source = 'public-form' where source = 'Public form';
