-- Merging runs in the merge_contacts edge function, the SQL twin is unused
drop function if exists public.merge_contacts(bigint, bigint);

-- A candidate can be recommended again: every issued letter is kept
alter table public.recommendation_letters drop constraint recommendation_letters_application_id_key;
create index recommendation_letters_application_id_idx on public.recommendation_letters using btree (application_id);

-- Deleting a unit or a vacancy cascades to applications and letters
drop policy "Company Delete Policy" on public.companies;
create policy "Company delete: administrator" on public.companies for delete to authenticated using (public.is_admin());

drop policy "Enable delete for authenticated users only" on public.jobs;
create policy "Vacancy delete: administrator or working recruiter" on public.jobs for delete to authenticated
    using (public.is_admin() or sales_id = public.current_sales_id());
