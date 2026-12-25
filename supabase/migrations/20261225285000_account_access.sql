-- Account status (#152): a disabled account reads and writes nothing, even
-- with an access token issued before it was disabled.

create or replace function public.is_active_user() returns boolean
    language sql stable security definer
    set search_path to ''
    as $$
  select exists (
    select 1 from public.sales where user_id = auth.uid() and not disabled
  );
$$;

revoke all on function public.is_active_user() from public, anon;
grant all on function public.is_active_user() to authenticated;
grant all on function public.is_active_user() to service_role;

create or replace function public.is_admin() returns boolean
    language plpgsql security definer
    set search_path to ''
    as $$
begin
  return exists (
    select 1 from public.sales where user_id = auth.uid() and administrator = true and not disabled
  );
end;
$$;

create or replace function public.current_sales_id() returns bigint
    language sql stable security definer
    set search_path to ''
    as $$
  select id from public.sales where user_id = auth.uid() and not disabled;
$$;

create or replace function public.handle_new_user() returns trigger
    language plpgsql security definer
    set search_path to ''
    as $$
declare
  sales_count int;
begin
  -- Only one of several simultaneous sign-ups can be the first user
  perform pg_advisory_xact_lock(hashtext('handle_new_user'));

  select count(id) into sales_count
  from public.sales;

  delete from public.user_invitations where user_id = new.id;
  if sales_count > 0 and not found and not new.is_sso_user then
    raise exception 'Sign up is not allowed';
  end if;

  -- A disabled person must not come back through single sign-on
  if new.is_sso_user and exists (
    select 1 from public.sales
    where disabled
      and (lower(email) = lower(new.email) or secondary_emails ? lower(new.email))
  ) then
    raise exception 'Sign up is not allowed';
  end if;

  insert into public.sales (first_name, last_name, email, user_id, administrator)
  values (
    coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data -> 'custom_claims' ->> 'first_name', 'Pending'),
    coalesce(new.raw_user_meta_data ->> 'last_name', new.raw_user_meta_data -> 'custom_claims' ->> 'last_name', 'Pending'),
    new.email,
    new.id,
    case when sales_count > 0 then FALSE else TRUE end
  );
  return new;
end;
$$;

create policy "Active account required" on public.companies as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.contacts as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.contact_notes as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.sales as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.tags as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.tasks as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.configuration as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.favicons_excluded_domains as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.user_invitations as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipelines as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.pipeline_stages as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.jobs as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.applications as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.application_stage_changes as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.interviews as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.unit_contact_points as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.recommendation_letters as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.candidate_id_aliases as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on public.audit_log as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "Active account required" on storage.objects as restrictive for all to authenticated
    using ((select public.is_active_user())) with check ((select public.is_active_user()));
