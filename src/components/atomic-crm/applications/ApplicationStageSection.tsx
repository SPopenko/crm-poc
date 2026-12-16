import { isDeclinedKind } from "../pipelines/stageKinds";
import { useState } from "react";
import {
  useDataProvider,
  useGetList,
  useGetOne,
  useNotify,
  useRefresh,
} from "ra-core";
import { RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { CrmDataProvider } from "../providers/types";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type {
  ApplicationStageChange,
  ApplicationSummary,
  Job,
  PipelineStage,
  Sale,
} from "../types";
import { findReopenStageId } from "./applicationHistory";
import { ApplicationStageSelect } from "./ApplicationStageSelect";
import { salesName } from "./salesName";
import { useApplicationTranslate } from "./useApplicationTranslate";

/**
 * Stage select and time in stage, the submission line, and for a rejected
 * application its reason and "Reopen" (back to the stage before rejection,
 * which clears the reason).
 */
export const ApplicationStageSection = ({
  application,
  stages,
  pipelineId,
}: {
  application: ApplicationSummary;
  stages: PipelineStage[];
  pipelineId: Job["pipeline_id"];
}) => {
  const t = useApplicationTranslate();
  const { rejectionReasons } = useConfigurationContext();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();
  const [isReopening, setIsReopening] = useState(false);
  const isRejected = isDeclinedKind(application.stage_kind);
  const { data: submitter } = useGetOne<Sale>(
    "sales",
    { id: application.submitted_by! },
    { enabled: application.submitted_by != null },
  );
  const { data: changes } = useGetList<ApplicationStageChange>(
    "application_stage_changes",
    {
      filter: { application_id: application.id },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "changed_at", order: "ASC" },
    },
    { enabled: isRejected },
  );

  const handleReopen = async () => {
    const toStageId = findReopenStageId({
      changes: changes ?? [],
      currentStageId: application.stage_id,
      stages,
    });
    if (toStageId == null) return;
    setIsReopening(true);
    try {
      await dataProvider.moveApplication({
        applicationId: application.id,
        toStageId,
      });
      notify(t("reopened"), { type: "success" });
      refresh();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    } finally {
      setIsReopening(false);
    }
  };

  const reasonLabel =
    rejectionReasons.find(
      (reason) => reason.value === application.rejection_reason,
    )?.label ?? application.rejection_reason;
  const submittedDate = application.submitted_at
    ? new Date(application.submitted_at).toLocaleDateString(undefined, {
        dateStyle: "medium",
      })
    : null;

  return (
    <section className="space-y-2">
      <div className="text-muted-foreground">{t("stage")}</div>
      <ApplicationStageSelect
        application={application}
        pipelineId={pipelineId}
      />
      <div className="text-xs text-muted-foreground">
        {t("in_stage_for", { smart_count: application.days_in_stage ?? 0 })}
      </div>
      {submittedDate ? (
        <div className="flex items-center gap-1 text-xs">
          <Send className="h-3 w-3" />
          {submitter
            ? t("submitted_by", {
                name: salesName(submitter),
                date: submittedDate,
              })
            : t("submitted_on", { date: submittedDate })}
        </div>
      ) : null}
      {isRejected ? (
        <div className="flex items-center justify-between gap-2 rounded-md bg-destructive/10 p-2">
          <span className="text-destructive">
            {t("rejected", { reason: reasonLabel ?? "—" })}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isReopening || !changes}
            onClick={handleReopen}
          >
            <RotateCcw className="h-4 w-4" />
            {t("reopen")}
          </Button>
        </div>
      ) : null}
    </section>
  );
};
