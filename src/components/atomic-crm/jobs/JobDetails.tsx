import { useGetOne, useRecordContext, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Avatar } from "../contacts/Avatar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company, Contact, JobSummary } from "../types";

/** Owned by E04 (jobs): Details tab: description, skills, terms, hiring manager */
export const JobDetails = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  if (!job) return null;
  return (
    <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>
            {translate("resources.jobs.fields.description")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          {job.description ? (
            <p className="whitespace-pre-line">{job.description}</p>
          ) : (
            <p className="text-muted-foreground">
              {translate("resources.jobs.details.no_description", {
                _: "No description yet",
              })}
            </p>
          )}
          {job.skills?.length ? (
            <div className="flex flex-col gap-2">
              <div className="text-muted-foreground">
                {translate("resources.jobs.fields.skills")}
              </div>
              <div className="flex flex-wrap gap-1">
                {job.skills.map((skill) => (
                  <Badge key={skill} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <div className="flex flex-col gap-4">
        <JobTerms job={job} />
        <HiringManagerCard job={job} />
      </div>
    </div>
  );
};

const JobTerms = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { guaranteeDays } = useConfigurationContext();
  const { data: company } = useGetOne<Company>("companies", {
    id: job.company_id,
  });
  const rows: Array<[string, string | null]> = [
    [
      translate("resources.jobs.fields.effective_fee_percent"),
      job.effective_fee_percent != null
        ? `${Number(job.effective_fee_percent)}%${
            job.fee_percent == null
              ? ` (${translate("resources.jobs.details.client_terms", { _: "client terms" })})`
              : ""
          }`
        : null,
    ],
    [
      translate("resources.jobs.details.fee_type", { _: "Fee type" }),
      company?.fee_type ?? null,
    ],
    [
      translate("resources.jobs.details.guarantee", { _: "Guarantee" }),
      translate("resources.jobs.details.guarantee_days", {
        smart_count: company?.guarantee_days ?? guaranteeDays ?? 0,
        _: "%{smart_count} day |||| %{smart_count} days",
      }),
    ],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {translate("resources.jobs.details.terms", { _: "Terms" })}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      </CardContent>
    </Card>
  );
};

const HiringManagerCard = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { data: contact } = useGetOne<Contact>(
    "contacts",
    { id: job.hiring_manager_id! },
    { enabled: job.hiring_manager_id != null },
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {translate("resources.jobs.fields.hiring_manager_id")}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        {contact ? (
          <Link
            to={`/contacts/${contact.id}/show`}
            className="flex items-center gap-3 hover:underline"
          >
            <Avatar record={contact} width={25} height={25} />
            <div className="flex flex-col">
              <span>
                {contact.first_name} {contact.last_name}
              </span>
              {contact.title ? (
                <span className="text-xs text-muted-foreground">
                  {contact.title}
                </span>
              ) : null}
            </div>
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </CardContent>
    </Card>
  );
};
