import { translateWhoCanApply } from "./vacancyModel";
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

import type { VacancySummary } from "../types";
import { getDuplicateVacancyData } from "./duplicateVacancy";
import { VacancyEditSheet } from "./VacancyEditSheet";
import { getFilledLabelArgs } from "./vacancyModel";
import { VacancyStatusMenu } from "./VacancyStatusMenu";
import { AddCandidatesButton } from "./pipeline/AddCandidatesButton";
import { useVacancyPermissions } from "./useVacancyPermissions";

/** Header card of the vacancy page: unit, title, status, actions and the meta row */
export const VacancyHeader = () => {
  const translate = useTranslate();
  const vacancy = useRecordContext<VacancySummary>();
  const [editOpen, setEditOpen] = useState(false);
  const permissions = useVacancyPermissions(vacancy ?? { status: "active" });
  if (!vacancy) return null;
  const isClosed = vacancy.status !== "active";
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Link
              to={`/units/${vacancy.unit_id}/show`}
              aria-label={vacancy.unit_name ?? undefined}
              className="flex size-11 flex-none items-center justify-center rounded-full bg-slate-600 text-xs font-semibold text-white"
            >
              {(vacancy.unit_name ?? "").slice(0, 3).toUpperCase()}
            </Link>
            <div>
              <h1 className="text-2xl font-semibold">{vacancy.title}</h1>
              <Link
                to={`/units/${vacancy.unit_id}/show`}
                className="text-sm text-muted-foreground hover:underline"
              >
                {vacancy.unit_name}
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <VacancyStatusMenu vacancy={vacancy} />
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
            {permissions.canTake ? <TakeButton vacancy={vacancy} /> : null}
            {permissions.canWork ? (
              <AddCandidatesButton vacancyId={vacancy.id} />
            ) : null}
            {isClosed ? <DuplicateButton vacancy={vacancy} /> : null}
          </div>
        </div>
        <VacancyMeta vacancy={vacancy} />
      </CardContent>
      <VacancyEditSheet
        vacancy={vacancy}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </Card>
  );
};

/** Meta row: position code, who can apply, openings filled, decision-maker, recruiter */
const VacancyMeta = ({ vacancy }: { vacancy: VacancySummary }) => {
  const translate = useTranslate();
  const { canRelease } = useVacancyPermissions(vacancy);
  return (
    <ul
      className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
      aria-label={translate("resources.vacancies.facts.label", {
        _: "Vacancy facts",
      })}
    >
      {vacancy.position_code ? (
        <MetaItem icon={<Briefcase />} title="position_code">
          {translate("resources.vacancies.facts.position_code", {
            code: vacancy.position_code,
            _: "Position %{code}",
          })}
        </MetaItem>
      ) : null}
      {vacancy.who_can_apply ? (
        <MetaItem icon={<Globe />} title="who_can_apply">
          {translateWhoCanApply(vacancy.who_can_apply, translate)}
        </MetaItem>
      ) : null}
      <MetaItem icon={<Users />} title="openings">
        {translate("resources.vacancies.facts.openings_filled", {
          ...getFilledLabelArgs(vacancy),
          smart_count: vacancy.openings ?? 1,
          _: "%{filled} of %{openings} opening filled |||| %{filled} of %{openings} openings filled",
        })}
      </MetaItem>
      {vacancy.decision_maker_name ? (
        <MetaItem icon={<UserCheck />} title="decision_maker">
          {vacancy.decision_maker_name}
        </MetaItem>
      ) : null}
      <MetaItem icon={<User />} title="recruiter">
        {vacancy.recruiter_name ? (
          vacancy.recruiter_name
        ) : (
          <span className="text-orange-700 dark:text-orange-400">
            {translate("resources.vacancies.list.unassigned", {
              _: "Unassigned",
            })}
          </span>
        )}
        {canRelease ? <ReleaseButton vacancy={vacancy} /> : null}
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
const TakeButton = ({ vacancy }: { vacancy: VacancySummary }) => {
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
          "vacancies",
          {
            id: vacancy.id,
            data: { staff_id: identity?.id },
            previousData: vacancy,
          },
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
      {translate("resources.vacancies.take", { _: "Take this vacancy" })}
    </Button>
  );
};

/** Release: the vacancy goes back to nobody, so another recruiter can take it */
const ReleaseButton = ({ vacancy }: { vacancy: VacancySummary }) => {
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
          "vacancies",
          { id: vacancy.id, data: { staff_id: null }, previousData: vacancy },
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
      {translate("resources.vacancies.release", { _: "Release" })}
    </Button>
  );
};

/** "Duplicate as new": an Active copy of a closed vacancy */
const DuplicateButton = ({ vacancy }: { vacancy: VacancySummary }) => {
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
        const data = getDuplicateVacancyData(vacancy);
        create(
          "vacancies",
          { data },
          {
            onSuccess: (created) => {
              notify("resources.vacancies.duplicated", {
                type: "success",
                messageArgs: {
                  title: data.title,
                  _: 'Created "%{title}" as a new Active vacancy with the same details',
                },
              });
              redirect("show", "vacancies", created.id);
            },
            onError: () =>
              notify("ra.notification.http_error", { type: "error" }),
          },
        );
      }}
    >
      {translate("resources.vacancies.duplicate", { _: "Duplicate as new" })}
    </Button>
  );
};
