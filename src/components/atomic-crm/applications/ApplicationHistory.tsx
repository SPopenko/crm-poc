import { isDeclinedKind } from "../pipelines/stageKinds";
import { useGetList, useGetMany, useLocaleState } from "ra-core";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type {
  ApplicationStageChange,
  ApplicationSummary,
  PipelineStage,
  StaffMember,
} from "../types";
import { sortStageChanges } from "./applicationHistory";
import { staffName } from "./staffName";
import { useApplicationTranslate } from "./useApplicationTranslate";

/** Stage history: every move of the application, oldest first, with who moved it */
export const ApplicationHistory = ({
  application,
  stages,
}: {
  application: ApplicationSummary;
  stages: PipelineStage[];
}) => {
  const t = useApplicationTranslate();
  const [locale = "en"] = useLocaleState();
  const { rejectionReasons } = useConfigurationContext();
  const { data: changes } = useGetList<ApplicationStageChange>(
    "application_stage_changes",
    {
      filter: { application_id: application.id },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "changed_at", order: "ASC" },
    },
  );
  const ordered = sortStageChanges(changes ?? []);
  const staffIds = [
    ...new Set(
      ordered
        .map((change) => change.staff_id)
        .filter((id) => id != null)
        .map(String),
    ),
  ];
  const { data: staff } = useGetMany<StaffMember>(
    "staff",
    { ids: staffIds },
    { enabled: staffIds.length > 0 },
  );
  const reasonLabel = (value?: string | null) =>
    rejectionReasons.find((reason) => reason.value === value)?.label ?? value;

  return (
    <section aria-labelledby="application-history-title" className="space-y-2">
      <h3 id="application-history-title" className="font-medium">
        {t("history")}
      </h3>
      {ordered.length === 0 ? (
        <p className="text-muted-foreground">{t("no_history")}</p>
      ) : (
        <ol className="space-y-3 border-l pl-4">
          {ordered.map((change, index) => {
            const stage = stages.find(
              (item) => String(item.id) === String(change.to_stage_id),
            );
            const isCurrentRejection =
              index === ordered.length - 1 &&
              isDeclinedKind(stage?.kind) &&
              isDeclinedKind(application.stage_kind) &&
              application.rejection_reason;
            const staffMember = staff?.find(
              (item) => String(item.id) === String(change.staff_id),
            );
            return (
              <li key={change.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                <div className="font-medium">
                  {stage?.name ?? change.to_stage_name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t("history_by", {
                    date: new Date(change.changed_at).toLocaleString(locale),
                    name: staffName(staffMember) || "—",
                  })}
                </div>
                {isCurrentRejection ? (
                  <div className="text-xs text-destructive">
                    {t("rejected", {
                      reason: reasonLabel(application.rejection_reason),
                    })}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
