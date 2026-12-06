import { useState } from "react";
import { Pencil, UserPlus } from "lucide-react";
import { useGetOne, useRecordContext, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { JobSummary, Pipeline } from "../types";
import { AddCandidatesDialog } from "./AddCandidatesDialog";
import { JobEditSheet } from "./JobEditSheet";
import { formatSalaryRange, getFilledLabelArgs } from "./jobModel";
import { JobStatusMenu } from "./JobStatusMenu";

/** Slot owned by E04 (jobs): header card and facts row of the job page */
export const JobHeader = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  if (!job) return null;
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{job.title}</h1>
            <div className="text-sm text-muted-foreground">
              <Link
                to={`/companies/${job.company_id}/show`}
                className="hover:underline"
              >
                {job.company_name}
              </Link>
              {job.job_type_name ? (
                <Badge variant="secondary" className="ml-2">
                  {job.job_type_name}
                </Badge>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusMenu job={job} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-4 w-4" />
              {translate("ra.action.edit")}
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus className="h-4 w-4" />
              {translate("resources.jobs.add_candidates.title", {
                _: "Add candidates",
              })}
            </Button>
          </div>
        </div>
        <JobFacts job={job} />
      </CardContent>
      <JobEditSheet job={job} open={editOpen} onOpenChange={setEditOpen} />
      <AddCandidatesDialog
        jobId={job.id}
        open={addOpen}
        onClose={() => setAddOpen(false)}
      />
    </Card>
  );
};

/** Facts row: where, how, how much, how many, who */
export const JobFacts = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { workplaces, employmentTypes } = useConfigurationContext();
  const { data: pipeline } = useGetOne<Pipeline>("pipelines", {
    id: job.pipeline_id,
  });
  const workplace = workplaces.find((item) => item.value === job.workplace);
  const employmentType = employmentTypes.find(
    (item) => item.value === job.employment_type,
  );
  const salary = formatSalaryRange(job.salary_min, job.salary_max);
  const facts: Array<{ key: string; label: string; value: string | null }> = [
    {
      key: "location",
      label: translate("resources.jobs.fields.location"),
      value:
        [job.location, workplace?.label].filter(Boolean).join(" · ") || null,
    },
    {
      key: "employment_type",
      label: translate("resources.jobs.fields.employment_type"),
      value: employmentType?.label ?? job.employment_type,
    },
    {
      key: "salary",
      label: translate("resources.jobs.fields.salary"),
      value: salary,
    },
    {
      key: "fee",
      label: translate("resources.jobs.fields.effective_fee_percent"),
      value:
        job.effective_fee_percent != null
          ? `${Number(job.effective_fee_percent)}%`
          : null,
    },
    {
      key: "openings",
      label: translate("resources.jobs.fields.openings"),
      value: translate("resources.jobs.facts.filled", {
        ...getFilledLabelArgs(job),
        _: "%{filled} of %{openings} filled",
      }),
    },
    {
      key: "days_open",
      label: translate("resources.jobs.facts.days_open_label", {
        _: "Days open",
      }),
      value: translate("resources.jobs.facts.days_open", {
        smart_count: job.days_open ?? 0,
        _: "%{smart_count} day open |||| %{smart_count} days open",
      }),
    },
    {
      key: "hiring_manager",
      label: translate("resources.jobs.fields.hiring_manager_id"),
      value: job.hiring_manager_name ?? null,
    },
    {
      key: "recruiter",
      label: translate("resources.jobs.fields.recruiter"),
      value: job.recruiter_name ?? null,
    },
    {
      key: "pipeline",
      label: translate("resources.jobs.fields.pipeline_id"),
      value:
        [job.job_type_name, pipeline?.name].filter(Boolean).join(" · ") || null,
    },
  ];
  return (
    <dl
      className="flex flex-wrap gap-x-6 gap-y-2 text-sm"
      aria-label={translate("resources.jobs.facts.label", { _: "Job facts" })}
    >
      {facts
        .filter((fact) => fact.value)
        .map((fact) => (
          <div key={fact.key} className="flex flex-col" data-fact={fact.key}>
            <dt className="text-xs text-muted-foreground">{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
    </dl>
  );
};
