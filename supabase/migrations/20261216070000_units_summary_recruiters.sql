-- Units: recruiters on open vacancies and unassigned open vacancy count for the card grid
create or replace view public.companies_summary with (security_invoker = on) as
select
    c.id,
    c.created_at,
    c.name,
    c.sector,
    c.size,
    c.linkedin_url,
    c.website,
    c.phone_number,
    c.address,
    c.zipcode,
    c.city,
    c.state_abbr,
    c.sales_id,
    c.context_links,
    c.country,
    c.description,
    c.revenue,
    c.tax_identifier,
    c.logo,
    c.fee_percent,
    c.fee_type,
    c.retainer_amount,
    c.exclusive,
    c.guarantee_days,
    c.unit_type,
    c.region,
    c.notes,
    count(distinct co.id) as nb_contacts,
    count(distinct j.id) filter (where j.status = 'active') as nb_open_jobs,
    (select count(*) from public.unit_contact_points cp where cp.company_id = c.id) as nb_contact_points,
    coalesce(array_remove(array_agg(distinct j.sales_id) filter (where j.status = 'active'), null), '{}'::bigint[]) as open_recruiter_ids,
    count(distinct j.id) filter (where j.status = 'active' and j.sales_id is null) as nb_unassigned_open_jobs
from public.companies c
    left join public.contacts co on c.id = co.company_id
    left join public.jobs j on c.id = j.company_id
group by c.id;
