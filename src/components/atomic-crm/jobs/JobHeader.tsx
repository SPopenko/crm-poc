import { translateWhoCanApply } from "./jobModel";
import { Briefcase, Globe, Pencil, User, UserCheck, Users } from "lucide-react";
import { useState } from "react";
import {
  useCreate,
  useGetIdentity,
  useNotify,
  useRecordContext,
  useRedirect,
  useRefresh,
  useTranslate,
  useUpdate,
} from "ra-core";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import type { JobSummary } from "../types";
import { getDuplicateVacancyData } from "./duplicateVacancy";
import { JobEditSheet } from "./JobEditSheet";
import { getFilledLabelArgs } from "./jobModel";
import { JobStatusMenu } from "./JobStatusMenu";
import { AddCandidatesButton } from "./pipeline/AddCandidatesButton";
import { useVacancyPermissions } from "./useVacancyPermissions";

/** Header card of the vacancy page: unit, title, status, actions and the meta row */
export const JobHeader = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  const [editOpen, setEditOpen] = useState(false);
  const permissions = useVacancyPermissions(job ?? { status: "active" });
  if (!job) return null;
  const isClosed = job.status !== "active";
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Link
              to={`/companies/${job.company_id}/show`}
              aria-label={job.company_name ?? undefined}
              className="flex size-11 flex-none items-center justify-center rounded-full bg-slate-600 text-xs font-semibold text-white"
            >
              {(job.company_name ?? "").slice(0, 3).toUpperCase()}
            </Link>
            <div>
              <h1 className="text-2xl font-semibold">{job.title}</h1>
              <Link
                to={`/companies/${job.company_id}/show`}
                className="text-sm text-muted-foreground hover:underline"
              >
                {job.company_name}
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusMenu job={job} />
            {permissions.canEdit ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="h-4 w-4" />
                {translate("ra.action.edit")}
              </Button>
            ) : null}
            {permissions.canTake ? <TakeButton job={job} /> : null}
            {permissions.canWork ? (
              <AddCandidatesButton jobId={job.id} />
            ) : null}
            {isClosed ? <DuplicateButton job={job} /> : null}
          </div>
        </div>
        <VacancyMeta job={job} />
      </CardContent>
      <JobEditSheet job={job} open={editOpen} onOpenChange={setEditOpen} />
    </Card>
  );
};

/** Meta row: position code, who can apply, openings filled, decision-maker, recruiter */
const VacancyMeta = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { canRelease } = useVacancyPermissions(job);
  return (
    <ul
      className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
      aria-label={translate("resources.jobs.facts.label", {
        _: "Vacancy facts",
      })}
    >
      {job.position_code ? (
        <MetaItem icon={<Briefcase />} title="position_code">
          {translate("resources.jobs.facts.position_code", {
            code: job.position_code,
            _: "Position %{code}",
          })}
        </MetaItem>
      ) : null}
      {job.who_can_apply ? (
        <MetaItem icon={<Globe />} title="who_can_apply">
          {translateWhoCanApply(job.who_can_apply, translate)}
        </MetaItem>
      ) : null}
      <MetaItem icon={<Users />} title="openings">
        {translate("resources.jobs.facts.openings_filled", {
          ...getFilledLabelArgs(job),
          _: "%{filled} of %{openings} openings filled",
        })}
      </MetaItem>
      {job.decision_maker_name ? (
        <MetaItem icon={<UserCheck />} title="decision_maker">
          {job.decision_maker_name}
        </MetaItem>
      ) : null}
      <MetaItem icon={<User />} title="recruiter">
        {job.recruiter_name ? (
          job.recruiter_name
        ) : (
          <span className="text-orange-700 dark:text-orange-400">
            {translate("resources.jobs.list.unassigned", { _: "Unassigned" })}
          </span>
        )}
        {canRelease ? <ReleaseButton job={job} /> : null}
      </MetaItem>
    </ul>
  );
};

const MetaItem = ({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) => (
  <li
    data-fact={title}
    className="flex items-center gap-1.5 [&_svg]:size-4 [&_svg]:text-muted-foreground"
  >
    {icon}
    {children}
  </li>
);

/** Take an unassigned vacancy: its recruiter becomes the signed-in one */
const TakeButton = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const [update, { isPending }] = useUpdate();
  const refresh = useRefresh();
  const notify = useNotify();
  return (
    <Button
      size="sm"
      disabled={isPending || identity == null}
      onClick={() =>
        update(
          "jobs",
          { id: job.id, data: { sales_id: identity?.id }, previousData: job },
          {
            mutationMode: "pessimistic",
            onSuccess: () => refresh(),
            onError: (error: unknown) =>
              notify(
                error instanceof Error
                  ? error.message
                  : "ra.notification.http_error",
                { type: "error" },
              ),
          },
        )
      }
    >
      {translate("resources.jobs.take", { _: "Take this vacancy" })}
    </Button>
  );
};

/** Release: the vacancy goes back to nobody, so another recruiter can take it */
const ReleaseButton = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const [update, { isPending }] = useUpdate();
  const refresh = useRefresh();
  const notify = useNotify();
  return (
    <Button
      variant="link"
      size="sm"
      className="h-auto px-1 py-0 text-muted-foreground"
      disabled={isPending}
      onClick={() =>
        update(
          "jobs",
          { id: job.id, data: { sales_id: null }, previousData: job },
          {
            mutationMode: "pessimistic",
            onSuccess: () => refresh(),
            onError: (error: unknown) =>
              notify(
                error instanceof Error
                  ? error.message
                  : "ra.notification.http_error",
                { type: "error" },
              ),
          },
        )
      }
    >
      {translate("resources.jobs.release", { _: "Release" })}
    </Button>
  );
};

/** "Duplicate as new": an Active copy of a closed vacancy */
const DuplicateButton = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const [create, { isPending }] = useCreate();
  const notify = useNotify();
  const redirect = useRedirect();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={() => {
        const data = getDuplicateVacancyData(job);
        create(
          "jobs",
          { data },
          {
            onSuccess: (created) => {
              notify("resources.jobs.duplicated", {
                type: "success",
                messageArgs: {
                  title: data.title,
                  _: 'Created "%{title}" as a new Active vacancy with the same details',
                },
              });
              redirect("show", "jobs", created.id);
            },
            onError: () =>
              notify("ra.notification.http_error", { type: "error" }),
          },
        );
      }}
    >
      {translate("resources.jobs.duplicate", { _: "Duplicate as new" })}
    </Button>
  );
};
