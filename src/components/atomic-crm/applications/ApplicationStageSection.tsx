import { useLocaleState } from "ra-core";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { ApplicationSummary, Vacancy, PipelineStage } from "../types";
import { isDeclinedKind } from "../pipelines/stageKinds";
import { ApplicationStageSelect } from "./ApplicationStageSelect";
import { useApplicationTranslate } from "./useApplicationTranslate";

/**
 * Stage select with time in stage, how the candidate applied, and for a
 * declined application its reason. Picking another stage reopens it.
 */
export const ApplicationStageSection = ({
  application,
  pipelineId,
}: {
  application: ApplicationSummary;
  stages: PipelineStage[];
  pipelineId: Vacancy["pipeline_id"];
}) => {
  const t = useApplicationTranslate();
  const [locale = "en"] = useLocaleState();
  const { rejectionReasons, candidateSources } = useConfigurationContext();
  const isDeclined = isDeclinedKind(application.stage_kind);
  const reasonLabel =
    rejectionReasons.find(
      (reason) => reason.value === application.rejection_reason,
    )?.label ?? application.rejection_reason;
  const sourceLabel =
    application.source === "manual"
      ? null
      : (candidateSources.find((item) => item.value === application.source)
          ?.label ?? application.source);
  const appliedOn = application.created_at
    ? new Date(application.created_at).toLocaleDateString(locale, {
        dateStyle: "medium",
      })
    : "";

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
      {isDeclined ? (
        <div className="rounded-md bg-destructive/10 p-2 text-destructive">
          {t("rejected", { reason: reasonLabel ?? "—" })}
        </div>
      ) : null}
      <div className="text-xs">
        {sourceLabel
          ? t("applied_via", { source: sourceLabel, date: appliedOn })
          : t("added_manually", { date: appliedOn })}
      </div>
    </section>
  );
};
