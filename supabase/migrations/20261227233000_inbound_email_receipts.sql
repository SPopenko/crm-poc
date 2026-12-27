-- Emails the inbound webhook has handled, so that each is processed once

create table if not exists public.inbound_email_receipts (
    fingerprint text primary key,
    received_at timestamp with time zone not null default now(),
    processed_at timestamp with time zone
);

alter table public.inbound_email_receipts enable row level security;

drop policy if exists "Active account required" on public.inbound_email_receipts;
create policy "Active account required" on public.inbound_email_receipts as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));

revoke all on table public.inbound_email_receipts from anon, authenticated;
grant all on table public.inbound_email_receipts to service_role;
