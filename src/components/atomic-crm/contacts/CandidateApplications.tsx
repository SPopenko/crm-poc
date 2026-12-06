import {
  useGetList,
  useGetMany,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { Link } from "react-router";
import { Separator } from "@/components/ui/separator";

import { ApplicationStageSelect } from "../applications/ApplicationStageSelect";
import { formatRelativeDate } from "../misc/RelativeDate";
import type { ApplicationSummary, Contact, Job } from "../types";
import { AddToJobButton } from "./AddToJobButton";

/**
 * Candidate profile "Applications (N)" section (E08): one row per
 * application with an inline stage select (same dialogs as the board, via
 * useStageMove), time in stage, next interview and a link that opens the
 * application panel on the job board. "Add to job" adds the candidate to an
 * open job's entry stage.
 */
export const CandidateApplications = () => {
  const translate = useTranslate();
  const record = useRecordContext<Contact>();
  const { data: applications = [], isPending } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { contact_id: record?.id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "stage_entered_at", order: "DESC" },
    },
    { enabled: record?.id != null },
  );
  // The stage select needs each job's pipeline, absent from the summary view
  const { data: jobs = [] } = useGetMany<Job>(
    "jobs",
    {
      ids: [...new Set(applications.map((application) => application.job_id))],
    },
    { enabled: applications.length > 0 },
  );
  if (!record) return null;

  return (
    <section
      className="mt-6"
      aria-label={translate("resources.applications.name", {
        smart_count: 2,
      })}
    >
      <div className="flex items-center justify-between">
        <h6 className="text-lg font-semibold">
          {translate("resources.contacts.profile.applications", {
            _: "Applications (%{count})",
            count: applications.length,
          })}
        </h6>
        <AddToJobButton
          contact={record}
          excludedJobIds={applications.map((application) => application.job_id)}
        />
      </div>
      <Separator className="my-2" />
      {!isPending && applications.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {translate("resources.contacts.profile.no_applications", {
            _: "Not in any job yet.",
          })}
        </p>
      )}
      <ul className="divide-y">
        {applications.map((application) => (
          <ApplicationRow
            key={application.id}
            application={application}
            pipelineId={
              jobs.find((job) => String(job.id) === String(application.job_id))
                ?.pipeline_id
            }
          />
        ))}
      </ul>
    </section>
  );
};

const ApplicationRow = ({
  application,
  pipelineId,
}: {
  application: ApplicationSummary;
  pipelineId?: Job["pipeline_id"];
}) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  return (
    <li className="grid grid-cols-[1fr_11rem] items-center gap-x-4 gap-y-1 py-2 text-sm">
      <div className="min-w-0">
        <Link
          to={`/jobs/${application.job_id}/show`}
          className="font-medium hover:underline"
        >
          {application.job_title}
        </Link>
        {application.company_name && (
          <span className="text-muted-foreground">
            {" "}
            · {application.company_name}
          </span>
        )}
        <div className="text-xs text-muted-foreground">
          {translate("resources.contacts.profile.days_in_stage", {
            _: "In this stage for %{days}d",
            days: application.days_in_stage ?? 0,
          })}
          {application.next_interview_at && (
            <>
              {" · "}
              {translate("resources.contacts.profile.next_interview", {
                _: "Next interview %{date}",
                date: formatRelativeDate(application.next_interview_at, locale),
              })}
            </>
          )}
          {" · "}
          <Link
            to={`/jobs/${application.job_id}/show?application=${application.id}`}
            className="underline hover:no-underline"
          >
            {translate("resources.contacts.profile.open_application", {
              _: "Open",
            })}
          </Link>
        </div>
      </div>
      <div>
        {pipelineId != null ? (
          <ApplicationStageSelect
            application={application}
            pipelineId={pipelineId}
          />
        ) : (
          <span className="text-muted-foreground">
            {application.stage_name}
          </span>
        )}
      </div>
    </li>
  );
};
