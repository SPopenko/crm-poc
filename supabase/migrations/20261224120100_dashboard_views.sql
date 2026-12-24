-- Dashboard figures are counted and filtered in the database (#142)
create or replace view public.interviews_summary with (security_invoker = on) as
select
    i.*,
    a.job_id,
    a.contact_id,
    j.sales_id as job_sales_id,
    co.first_name,
    co.last_name,
    j.title as job_title,
    c.name as company_name
from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.contacts co on co.id = a.contact_id
    join public.jobs j on j.id = a.job_id
    left join public.companies c on c.id = j.company_id;

create or replace view public.recommendation_letters_summary with (security_invoker = on) as
select
    l.id,
    l.application_id,
    l.issued_at,
    j.sales_id as job_sales_id
from public.recommendation_letters l
    join public.applications a on a.id = l.application_id
    join public.jobs j on j.id = a.job_id;

grant all on table public.interviews_summary to anon;
grant all on table public.interviews_summary to authenticated;
grant all on table public.interviews_summary to service_role;
grant all on table public.recommendation_letters_summary to anon;
grant all on table public.recommendation_letters_summary to authenticated;
grant all on table public.recommendation_letters_summary to service_role;
