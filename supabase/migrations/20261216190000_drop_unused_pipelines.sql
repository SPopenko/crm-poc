-- v1.1 has one global recruitment pipeline. The v1 per-job-type pipelines that the
-- first foundation migration seeded stay behind unused; drop them (stages cascade).
delete from public.pipelines p
where not p.is_default
  and not exists (select 1 from public.jobs j where j.pipeline_id = p.id)
  and not exists (
    select 1
    from public.applications a
    join public.pipeline_stages s on s.id = a.stage_id
    where s.pipeline_id = p.id
  );
